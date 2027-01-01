-- Your own auctions: which are undercut or have run out, and what to do about each.
-- Runs when you open the auction house, if it is switched on. It only reads. It never posts, buys or cancels.
local _, ns = ...
local AH = C_AuctionHouse
local function secret(v) return issecretvalue and issecretvalue(v) end
ns.mine = { state = "none", rows = {} } -- state: none, loading, looking, done

-- deposits: what the game asks each time you list something, for one item
local function posted(calc) return function(loc, duration, n)
  local id = C_Item.DoesItemExist and C_Item.DoesItemExist(loc) and C_Item.GetItemID(loc)
  if not id then return end
  local ok, d
  if calc == "CalculateCommodityDeposit" then ok, d = pcall(AH[calc], id, duration, n) else ok, d = pcall(AH[calc], loc, duration, n) end
  if ok and type(d) == "number" and not secret(d) and (n or 0) > 0 then ns.db.deposit[id] = math.floor(d / n + .5) end
end end
for fn, calc in pairs({ PostCommodity = "CalculateCommodityDeposit", PostItem = "CalculateItemDeposit" }) do
  if AH[fn] and AH[calc] then local f = posted(calc); hooksecurefunc(AH, fn, function(...) if ns.db then pcall(f, ...) end end) end
end

-- Everything you have listed, one row for each item and price.
local function readMine()
  local by, rows = {}, {}
  for i = 1, AH.GetNumOwnedAuctions() do
    local a = AH.GetOwnedAuctionInfo(i)
    local price = a and (a.buyoutAmount or a.bidAmount)
    if a and a.status == 0 and a.itemKey and price and not secret(price) then
      local k = a.itemKey.itemID .. ":" .. price
      local r = by[k]
      if not r then r = { id = a.itemKey.itemID, key = a.itemKey, price = price, n = 0, lots = 0, left = nil }; by[k] = r; rows[#rows + 1] = r end
      r.n, r.lots = r.n + (a.quantity or 1), r.lots + 1
      if a.timeLeftSeconds then r.left = math.min(r.left or math.huge, a.timeLeftSeconds) end
    end
  end
  return rows
end

-- The cheapest of someone else's, and how many of theirs are cheaper than yours.
local function readMarket(id, key)
  local out = {}
  local function add(price, n, own) if price and not secret(price) then out[#out + 1] = { price, n or 1, own } end end
  if AH.GetNumCommoditySearchResults(id) > 0 then
    for i = 1, math.min(60, AH.GetNumCommoditySearchResults(id)) do local r = AH.GetCommoditySearchResultInfo(id, i); if r then add(r.unitPrice, r.quantity - (r.numOwnerItems or 0), r.containsOwnerItem and r.quantity <= (r.numOwnerItems or 0)) end end
  else
    for i = 1, math.min(60, AH.GetNumItemSearchResults(key)) do local r = AH.GetItemSearchResultInfo(key, i); if r then add(r.buyoutAmount, r.quantity, r.containsOwnerItem) end end
  end
  return out
end
function ns.Undercut(row, market)
  local low, ahead
  for _, m in ipairs(market) do if not m[3] and m[2] > 0 then
    if not low or m[1] < low then low = m[1] end
    if m[1] < row.price then ahead = (ahead or 0) + m[2] end
  end end
  return low, ahead or 0
end

-- What to do. Returns: kind (ok, wait, relist, hold), short text, reason.
local function keep(price) return price * (1 - (ns.data.cut or .05)) end
function ns.Advice(row)
  local d = ns.data.items[row.id] or {}
  local low, ahead = row.low, row.ahead or 0
  if row.expired then
    local now = low or ns.Price(row.id)
    if not now then return "relist", "List again", "No one else is selling it right now" end
    local cost, made = ns.Cost(row.id)
    if d.hi and d.lo and now < d.lo and d.s then return "hold", "Wait to list", "The price is low now. It is usually best " .. d.s end
    if made and keep(now) < cost then return "hold", "Wait to list", "It sells for less than it costs to make" end
    return "relist", "List again at " .. ns.Money(now), d.s and "Best time to sell: " .. d.s or "The cheapest price now"
  end
  if not row.checked then return "ok", "Not checked yet", "" end
  if not low then return "ok", "Leave it", "You’re the only seller" end
  if ahead == 0 then return "ok", "Leave it", low == row.price and "You share the lowest price" or "You’re the cheapest" end
  -- A few cheaper ones are gone in a few hours when the item sells fast.
  if d.v and ahead <= d.v / 6 then return "wait", "Wait", ("Only %s cheaper, and about %s sell a day"):format(BreakUpLargeNumbers(ahead), BreakUpLargeNumbers(d.v)) end
  local cost, made = ns.Cost(row.id)
  if made and keep(low) < cost then return "wait", "Wait", "The lowest price is less than it costs to make" end
  if d.lo and low < d.lo and d.s then return "wait", "Wait", "The price is low now. It is usually best " .. d.s end
  if row.left and row.left < 7200 then return "relist", "Let it run out", "Then list again at " .. ns.Money(low) end
  local dep = ns.db.deposit[row.id] or 0
  -- Cancelling loses the deposit, so the drop has to be worth it.
  return "relist", "Lower to " .. ns.Money(low), ("%s cheaper than yours%s"):format(BreakUpLargeNumbers(ahead), dep > 0 and ". Cancelling costs the " .. ns.Money(dep * row.n) .. " deposit" or "")
end

-- Auctions that ran out in the last two days and aren't listed again.
local function expired(listed)
  local by, rows = {}, {}
  for _, e in ipairs(ns.db.expired) do
    if e.id and e.t > time() - 2 * 86400 and not e.cancelled and e.who == ns.char.name and not listed[e.id] and (ns.On("scanBags") == false or (ns.char.bags or {})[e.id]) then
      local r = by[e.id]; if not r then r = { id = e.id, n = 0, expired = true }; by[e.id] = r; rows[#rows + 1] = r end
      r.n = r.n + e.n
    end
  end
  for _, r in ipairs(rows) do local have = (ns.char.bags or {})[r.id]; if have then r.n = math.min(r.n, have) end end
  return rows
end

local queue, waiting, asked = {}, nil, 0
local function finish() waiting = nil; ns.mine.state, ns.mine.at = "done", time(); ns.Changed()
  if not ns.mine.told and ns.On("auctionCheck") then
    ns.mine.told = true
    local under, out = 0, 0
    for _, r in ipairs(ns.mine.rows) do if r.expired then out = out + 1 elseif (r.ahead or 0) > 0 then under = under + 1 end end
    if under + out > 0 then ns.Print(("%d of your auctions undercut, %d ran out. See My auctions in /at."):format(under, out)) end
  end
end
local function nextItem()
  if not ns.atAuction or ns.mine.state ~= "looking" then return end
  local q = queue[1]
  if not q then return finish() end
  -- The game allows only so many searches at once: wait for its go-ahead.
  if AH.IsThrottledMessageSystemReady and not AH.IsThrottledMessageSystemReady() then return end
  if waiting then return end
  waiting, asked = q.id, asked + 1
  local this = asked
  AH.SendSearchQuery(q.key, {}, false)
  C_Timer.After(6, function() if waiting == q.id and this == asked then waiting = nil; table.remove(queue, 1); nextItem() end end) -- no answer: move on
end
local function answer(id)
  if waiting ~= id then return end
  local q = table.remove(queue, 1); waiting = nil
  local market = readMarket(id, q.key)
  for _, r in ipairs(ns.mine.rows) do if r.id == id then r.low, r.ahead = ns.Undercut(r, market); r.checked = true end end
  ns.Changed(); C_Timer.After(.1, nextItem)
end

function ns.CheckAuctions()
  if not ns.atAuction or ns.mine.state == "loading" or ns.mine.state == "looking" then return end
  ns.mine.state, ns.mine.rows, queue, waiting = "loading", {}, {}, nil
  AH.QueryOwnedAuctions({})
  ns.Changed()
end
local function gotMine()
  if ns.mine.state ~= "loading" then return end
  local rows, listed, seen = readMine(), {}, {}
  for _, r in ipairs(rows) do listed[r.id] = true end
  for _, r in ipairs(expired(listed)) do rows[#rows + 1] = r end
  for _, r in ipairs(rows) do if not seen[r.id] and not r.expired and #queue < 40 then seen[r.id] = true; queue[#queue + 1] = { id = r.id, key = r.key } end end
  ns.mine.rows, ns.mine.state = rows, "looking"
  ns.Changed(); nextItem()
end

local f = CreateFrame("Frame")
local H = {
  OWNED_AUCTIONS_UPDATED = gotMine,
  COMMODITY_SEARCH_RESULTS_UPDATED = answer,
  ITEM_SEARCH_RESULTS_UPDATED = function(key) if key then answer(key.itemID) end end,
  AUCTION_HOUSE_THROTTLED_SYSTEM_READY = function() nextItem() end,
  AUCTION_HOUSE_SHOW = function() ns.mine.told = nil; if ns.On("auctionCheck") then C_Timer.After(1, ns.CheckAuctions) end end,
  AUCTION_HOUSE_CLOSED = function() queue, waiting = {}, nil; if ns.mine.state ~= "done" then ns.mine.state = "none" end end,
}
f:SetScript("OnEvent", function(_, event, ...) if ns.char then H[event](...) end end)
function ns.StartAuctions() for e in pairs(H) do f:RegisterEvent(e) end end

-- vendor prices: they set the deposit. The app marks the items it has none for, and each is asked for once, slowly.
function ns.ReadVendorPrices()
  local todo = {}
  for id, d in pairs(ns.data.items) do if d.u and ns.db.vendor[id] == nil then todo[#todo + 1] = id end end
  local i = 0
  local function step()
    for _ = 1, 5 do
      i = i + 1; local id = todo[i]; if not id then return end
      local price = select(11, C_Item.GetItemInfo(id))
      if price and not secret(price) then ns.db.vendor[id] = price end -- nil the first time: the game fetches it, and the next login reads it
    end
    C_Timer.After(1, step)
  end
  if #todo > 0 then C_Timer.After(20, step) end
end
