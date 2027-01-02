-- Shared state, settings and money text.
local ADDON, ns = ...
ns.DEFAULTS = {
  tooltips = true, tipDays = true, tipPrices = true, tipCraft = true, tipOwned = true,
  scanBags = true, trackProfit = true, openAtAuction = true, cooldownChat = true, cooldownSound = false, buySound = true,
  loginSummary = true, auctionCheck = true, readFavor = true, minimap = true,
}
ns.data = { items = {}, recipes = {}, best = {}, watch = {} }

function ns.Print(msg) DEFAULT_CHAT_FRAME:AddMessage("|cffffd88aAuction Timing:|r " .. msg) end
function ns.On(key) return ns.db and ns.db.settings[key] end

local GOLD, SILVER, COPPER = "|TInterface\\MoneyFrame\\UI-GoldIcon:0|t", "|TInterface\\MoneyFrame\\UI-SilverIcon:0|t", "|TInterface\\MoneyFrame\\UI-CopperIcon:0|t"
function ns.Money(c)
  if not c then return "–" end
  local neg = c < 0; c = math.floor(math.abs(c) + 0.5)
  local g, s, k = math.floor(c / 10000), math.floor(c % 10000 / 100), c % 100
  local t
  if g >= 100 then t = BreakUpLargeNumbers(g) .. GOLD
  elseif g > 0 then t = g .. GOLD .. (s > 0 and " " .. s .. SILVER or "")
  elseif s > 0 then t = s .. SILVER .. (k > 0 and s < 10 and " " .. k .. COPPER or "")
  else t = k .. COPPER end
  return (neg and "-" or "") .. t
end

function ns.Name(id)
  local d = ns.data.items[id]
  return d and d.n or C_Item.GetItemNameByID(id) or "Item " .. id
end
function ns.Icon(id) return C_Item.GetItemIconByID(id) or 134400 end
function ns.Quality(id)
  local q = C_Item.GetItemQualityByID(id)
  local c = q and ITEM_QUALITY_COLORS and ITEM_QUALITY_COLORS[q]
  if c then return c.r, c.g, c.b end
  return 1, 1, 1
end

function ns.Left(sec)
  if sec <= 0 then return "Ready" end
  local h = math.floor(sec / 3600)
  if h >= 24 then return ("%dd %dh"):format(math.floor(h / 24), h % 24) end
  if h > 0 then return ("%dh %dm"):format(h, math.floor(sec % 3600 / 60)) end
  return ("%dm"):format(math.max(1, math.floor(sec / 60)))
end

function ns.When(t) return (date("%a %I:%M %p", t):gsub(" 0", " ")) end

-- Auctionator's last scan if it is from today or yesterday, otherwise the price from the app.
-- Second value: true when it came from Auctionator.
function ns.Scanned(id)
  local A = Auctionator and Auctionator.API and Auctionator.API.v1
  if not A or not A.GetAuctionPriceByItemID then return end
  local ok, p = pcall(A.GetAuctionPriceByItemID, ADDON, id)
  if not ok or type(p) ~= "number" or p <= 0 then return end
  local ok2, age = pcall(A.GetAuctionAgeByItemID or function() end, ADDON, id)
  return p, ok2 and type(age) == "number" and age or nil
end
function ns.Price(id)
  local p, age = ns.Scanned(id)
  if p and age and age <= 1 then return p, true end
  local d = ns.data.items[id]
  return d and d.p or p, false
end

-- The cheaper of buying an item or making it with a recipe someone here knows. Second value: true when making it is cheaper.
local function known(spell)
  for _, c in pairs(ns.db.chars) do if (not c.faction or c.faction == ns.char.faction) and ns.Knows(c, spell) then return true end end
end
function ns.Cost(id, depth)
  local best, made = ns.Price(id), false
  depth = depth or 0
  if depth > 4 then return best, false end
  if not ns.byProduct then ns.IndexRecipes() end
  for _, spell in ipairs(ns.byProduct[id] or {}) do
    local r = ns.data.recipes[spell]
    if r and not r.c and known(spell) then
      local t = (r.g or 0) * r.q
      for i = 1, #r.r, 2 do local p = ns.Cost(r.r[i], depth + 1); t = p and t and t + p * r.r[i + 1] end
      if t and (not best or t / r.q < best * .95) then best, made = t / r.q, true end
    end
  end
  return best, made
end
-- What one craft of a recipe makes at today's prices, after the cut and its share of a crafting table. nil when a price is missing.
function ns.CraftProfit(r)
  local out = ns.Price(r.p)
  if not out then return end
  local cost = 0
  for i = 1, #r.r, 2 do
    local p = ns.Cost(r.r[i]); if not p then return end
    cost = cost + p * r.r[i + 1]
  end
  cost = cost / r.q + (r.g or 0)
  return out * (1 - (ns.data.cut or 0.05)) - cost, cost
end

-- How many of an item every scanned character on this faction holds, and who.
function ns.Owned(id)
  local total, who = 0, {}
  for _, c in pairs(ns.db.chars) do
    if c.faction == ns.char.faction then
      local n = (c.bags and c.bags[id] or 0) + (c.bank and c.bank[id] or 0)
      if n > 0 then total = total + n; who[#who + 1] = { c.name, n, c.class } end
    end
  end
  local w = ns.db.warband and ns.db.warband[id]
  if w then total = total + w; who[#who + 1] = { "Shared bank", w } end
  table.sort(who, function(a, b) return a[2] > b[2] end)
  return total, who
end

-- The plans the app sent, today's first. Each row remembers which plan it belongs to.
function ns.Plans()
  local d = ns.data
  local l = d.plans or d.plan and { d.plan } or {}
  for _, plan in ipairs(l) do for _, k in ipairs({ "buy", "craft", "sell" }) do for _, r in ipairs(plan[k] or {}) do r.plan = plan end end end
  return l
end
function ns.Ended(plan) return plan.till and plan.till < time() or false end
-- The plan you are looking at.
function ns.Plan()
  local l = ns.Plans()
  for _, plan in ipairs(l) do if plan.id == ns.db.planId then return plan end end
  return l[1]
end
-- Plans still going, with the one you are looking at first: what you buy or make counts for that one before the others.
function ns.Going()
  local o, now = {}, ns.Plan()
  if now and not ns.Ended(now) then o[1] = now end
  for _, plan in ipairs(ns.Plans()) do if plan ~= now and not ns.Ended(plan) then o[#o + 1] = plan end end
  return o
end
-- Progress through one plan. of: the plan or one of its rows; nil for the one you are looking at.
function ns.Progress(of)
  local plan = of and (of.plan or of.sell and of) or ns.Plan()
  if not plan then return end
  local all = ns.db.progressOf
  local p = all[plan.id]
  if not p then p = { id = plan.id, bought = {}, made = {}, done = {} }; all[plan.id] = p end
  p.want, p.seen = p.want or {}, time()
  return p
end
-- How many of a row to buy in all: the amount you typed in the shopping list, otherwise the plan's.
function ns.Want(row) return ns.Progress(row).want[row.key] or row.n end
function ns.SetLeft(row, n) -- n: how many more to buy; nil or 0 goes back to the plan's amount
  local p = ns.Progress(row)
  p.want[row.key] = n and n > 0 and (p.bought[row.key] or 0) + n or nil
end
function ns.LeftToBuy(row)
  local p = ns.Progress(row)
  if p.done["b" .. row.key] then return 0 end
  return math.max(0, ns.Want(row) - (p.bought[row.key] or 0))
end
function ns.LeftToMake(row)
  local p = ns.Progress(row)
  return p and row.n and not p.done["c" .. row.id] and math.max(0, row.n - (p.made[row.id] or 0)) or 0
end
function ns.Bought(id, n)
  for _, plan in ipairs(ns.Going()) do
    local p = ns.Progress(plan)
    for _, row in ipairs(plan.buy) do -- the same item can be due on two days: fill the first one first
      if row.id == id and n > 0 then
        local take = math.min(n, ns.LeftToBuy(row))
        p.bought[row.key], n = (p.bought[row.key] or 0) + take, n - take
      end
    end
  end
end
-- Counts a craft for the plan whose row you clicked, then for any other that still needs it.
function ns.Made(id, n)
  local first, l = ns.craft and ns.craft.row and ns.craft.row.plan, ns.Going()
  if first then table.insert(l, 1, first) end
  for _, plan in ipairs(l) do for _, row in ipairs(plan.craft or {}) do
    local left = row.id == id and n > 0 and ns.LeftToMake(row) or 0
    if left > 0 then local p, take = ns.Progress(plan), math.min(n, left); p.made[id], n = (p.made[id] or 0) + take, n - take end
  end end
end
-- How many rows still have something to buy, make and sell. due: only count what can be done by now.
function ns.Open(plan, due)
  local p, b, c, s = ns.Progress(plan), 0, 0, 0
  local function on(r) return not due or (r.from or 0) <= time() end
  for _, r in ipairs(plan.buy) do if ns.LeftToBuy(r) > 0 and on(r) then b = b + 1 end end
  for _, r in ipairs(plan.craft or {}) do if ns.LeftToMake(r) > 0 then c = c + 1 end end
  for _, r in ipairs(plan.sell) do if not p.done["s" .. r.id] and on(r) then s = s + 1 end end
  return b, c, s
end

-- redraw once however many things changed
local queued
function ns.Changed()
  if queued then return end
  queued = true
  C_Timer.After(0.1, function() queued = nil; if ns.Refresh then ns.Refresh() end end)
end

function AuctionTiming_Toggle() if ns.Toggle then ns.Toggle() end end
SLASH_AUCTIONTIMING1, SLASH_AUCTIONTIMING2 = "/at", "/auctiontiming"
SlashCmdList.AUCTIONTIMING = function() ns.Toggle() end

local f = CreateFrame("Frame")
f:RegisterEvent("ADDON_LOADED"); f:RegisterEvent("PLAYER_LOGIN"); f:RegisterEvent("PLAYER_ENTERING_WORLD")
f:SetScript("OnEvent", function(_, event, arg, reload)
  if event == "ADDON_LOADED" and arg == ADDON then
    local db = type(AuctionTimingDB) == "table" and AuctionTimingDB or {}
    AuctionTimingDB, ns.db = db, db
    db.v = 1
    for _, k in ipairs({ "settings", "chars", "sales", "buys", "seen", "crafted", "scan", "craftInfo", "expired", "progressOf", "deposit", "vendor", "favor", "remind", "rang" }) do db[k] = db[k] or {} end
    if db.progress then db.progressOf[db.progress.id or ""] = db.progressOf[db.progress.id or ""] or db.progress; db.progress = nil end -- before 1.7 there was one plan
    for id, p in pairs(db.progressOf) do if (p.seen or time()) < time() - 60 * 86400 then db.progressOf[id] = nil end end
    for k, v in pairs(ns.DEFAULTS) do if db.settings[k] == nil then db.settings[k] = v end end
    if type(AuctionTimingData) == "table" and AuctionTimingData.v == 1 then ns.data = AuctionTimingData end
  elseif event == "PLAYER_ENTERING_WORLD" then
    if reload then ns.reloaded = true end
  elseif event == "PLAYER_LOGIN" then
    local name, realm = UnitFullName("player")
    realm = realm or GetRealmName() or ""
    local key = name .. "-" .. realm
    local c = ns.db.chars[key] or {}
    ns.db.chars[key], ns.char, ns.charKey = c, c, key
    c.name, c.realm, c.faction = name, GetRealmName() or realm, UnitFactionGroup("player")
    c.class, c.level, c.seen = select(2, UnitClass("player")), UnitLevel("player"), time()
    c.profs, c.cd = c.profs or {}, c.cd or {}
    ns.Start()
  end
end)
