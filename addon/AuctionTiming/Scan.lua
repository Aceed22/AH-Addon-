-- Reads recipes, cooldowns, bags, the bank, Auctionator prices and auction mail.
local ADDON, ns = ...
local function secret(v) return issecretvalue and issecretvalue(v) end

-- recipes -----------------------------------------------------------------
-- The game only lists recipes while a profession window is open.
local KEY = { [171] = "alchemy", [164] = "blacksmithing", [185] = "cooking", [333] = "enchanting", [202] = "engineering", [129] = "first-aid",
  [356] = "fishing", [182] = "herbalism", [165] = "leatherworking", [186] = "mining", [393] = "skinning", [197] = "tailoring" }
ns.PROFESSION_ICON = { alchemy = 136240, blacksmithing = 136241, cooking = 133971, enchanting = 136244, engineering = 136243, ["first-aid"] = 135966,
  leatherworking = 133611, mining = 136248, tailoring = 136249 }

local function yes(fn) return fn and fn() end
-- The profession whose window is open, and the number that opens one.
function ns.ProfessionOpen()
  local base = C_TradeSkillUI.GetBaseProfessionInfo and C_TradeSkillUI.GetBaseProfessionInfo()
  if base then return KEY[base.professionID] or KEY[base.parentProfessionID or 0] or KEY[base.profession or 0] end
end
function ns.ProfessionLine(key)
  for id, k in pairs(KEY) do if k == key then return id end end
end
-- Where a recipe has to be made and how long it takes, for the app. s is "" when it can be made anywhere.
local function craftInfo(id)
  local T, out = C_TradeSkillUI, {}
  if T.GetRecipeRequirements then
    local ok, list = pcall(T.GetRecipeRequirements, id)
    if ok and type(list) == "table" then
      local names, focus = {}, Enum.RecipeRequirementType and Enum.RecipeRequirementType.SpellFocus
      for _, q in ipairs(list) do if q.name and not secret(q.name) and (focus == nil or q.type == focus) then names[#names + 1] = q.name end end
      out.s = table.concat(names, ", ")
    end
  end
  local i = C_Spell and C_Spell.GetSpellInfo and C_Spell.GetSpellInfo(id)
  if i and i.castTime and not secret(i.castTime) and i.castTime > 0 then out.t = i.castTime / 1000 end
  return (out.s or out.t) and out or nil
end
function ns.ScanRecipes()
  local T = C_TradeSkillUI
  if not ns.char or yes(T.IsTradeSkillLinked) or yes(T.IsTradeSkillGuild) or yes(T.IsNPCCrafting) then return end
  local base = T.GetBaseProfessionInfo and T.GetBaseProfessionInfo()
  if not base then return end
  local key = KEY[base.professionID] or KEY[base.parentProfessionID or 0] or KEY[base.profession or 0]
  if not key then return end
  local known, n = {}, 0
  for _, id in ipairs(T.GetAllRecipeIDs() or {}) do
    local info = T.GetRecipeInfo(id)
    if info and info.learned then known[id] = true; n = n + 1; ns.db.craftInfo[id] = craftInfo(id) or ns.db.craftInfo[id] end
  end
  if n == 0 then return end -- the list is not ready yet
  local old = ns.char.profs[key]
  ns.char.profs[key] = { name = base.professionName, skill = base.skillLevel, max = base.maxSkillLevel, recipes = known, n = n, at = time() }
  ns.ScanCooldowns()
  if not old or old.n ~= n then
    ns.Print(("saved %d %s recipes for %s. Use Sync in /at to send them to the app."):format(n, base.professionName or key, ns.char.name))
  end
  ns.Changed()
end

-- cooldowns ---------------------------------------------------------------
-- Tools that make something on their own cooldown: item, what it makes, the profession and skill it needs. The numbers match the app's.
local TOOLS = { [15846] = { spell = 19566, makes = 15409, prof = "leatherworking", skill = 250, c = 71 } } -- Salt Shaker
function ns.Knows(c, spell)
  for item, t in pairs(TOOLS) do if t.spell == spell then
    local p = c.profs and c.profs[t.prof]
    return c.tools and c.tools[item] and p and (p.skill or 0) >= t.skill or false
  end end
  for _, p in pairs(c.profs or {}) do if p.recipes and p.recipes[spell] then return true end end
end
local function remaining(spell)
  local T = C_TradeSkillUI
  local cd = T and T.GetRecipeCooldown and T.GetRecipeCooldown(spell)
  if type(cd) == "number" and not secret(cd) and cd > 60 then return cd end
  local i = C_Spell and C_Spell.GetSpellCooldown and C_Spell.GetSpellCooldown(spell)
  if i and not secret(i.startTime) and not secret(i.duration) and (i.duration or 0) > 60 then return i.startTime + i.duration - GetTime() end
  return 0
end
local function toolLeft(item)
  local get = C_Item and C_Item.GetItemCooldown or C_Container and C_Container.GetItemCooldown
  if not get then return end
  local start, length = get(item)
  if type(start) == "table" then start, length = start.startTime, start.duration end
  if not start or secret(start) or secret(length) then return end
  return start > 0 and (length or 0) > 60 and start + length - GetTime() or 0
end
-- Who has a Salt Shaker, in the bags or the bank, and when it is ready again. Using one starts its cooldown, which is how a use is counted.
local function scanTools()
  local c = ns.char
  c.tools = c.tools or {}
  for item, t in pairs(TOOLS) do
    local n = C_Item.GetItemCount and C_Item.GetItemCount(item, true) or 0
    if secret(n) then return end
    c.tools[item] = n > 0 and true or nil
    if n > 0 then
      local left, was = toolLeft(item), c.cd[t.spell]
      if left and left > 0 then
        c.cd[t.spell] = time() + math.floor(left)
        if was and was <= time() and left > t.c * 3600 - 600 then
          ns.db.crafted[t.spell] = (ns.db.crafted[t.spell] or 0) + 1
          local p = ns.Progress(); if p then p.made[t.makes] = (p.made[t.makes] or 0) + 1 end
        end
      elseif not was then c.cd[t.spell] = 0 end
    else c.cd[t.spell] = nil end
  end
end
function ns.ScanCooldowns()
  if not ns.char then return end
  scanTools()
  for spell, r in pairs(ns.data.recipes) do
    if r.c and not r.t and ns.Knows(ns.char, spell) then
      local left = remaining(spell)
      -- Keep a saved time that has not passed: right after login the game can still answer zero.
      if left > 0 then ns.char.cd[spell] = time() + math.floor(left)
      elseif not ns.char.cd[spell] then ns.char.cd[spell] = 0 end
    end
  end
  ns.Changed()
end
local told = {}
local function merchantItem(i)
  if GetMerchantItemID then return GetMerchantItemID(i) end
  local link = GetMerchantItemLink(i)
  return link and tonumber(link:match("item:(%d+)"))
end
local function announce()
  if ns.On("cooldownChat") or ns.On("cooldownSound") then
    for key, c in pairs(ns.db.chars) do
      for spell, at in pairs(c.cd or {}) do
        local r, id = ns.data.recipes[spell], key .. spell .. at
        if r and at > 0 and at <= time() and at > time() - 86400 * 2 and not told[id] and (c.told and c.told[spell]) ~= at then
          c.told = c.told or {}; told[id], c.told[spell] = true, at
          if ns.On("cooldownChat") then ns.Print(("%s is ready on %s."):format(r.n, c.name)) end
          if ns.On("cooldownSound") then PlaySound(SOUNDKIT and SOUNDKIT.READY_CHECK or 8960) end
        end
      end
    end
  end
end

-- bags and bank -----------------------------------------------------------
local BANK, SHARED = {}, {}
for k, v in pairs(Enum.BagIndex) do
  if k:find("^CharacterBankTab_") then BANK[#BANK + 1] = v elseif k:find("^AccountBankTab_") then SHARED[#SHARED + 1] = v end
end
local function count(bags)
  local out, slots = {}, 0
  for _, bag in ipairs(bags) do
    local n = C_Container.GetContainerNumSlots(bag) or 0
    slots = slots + n
    for slot = 1, n do
      local i = C_Container.GetContainerItemInfo(bag, slot)
      if i and i.itemID and not i.isBound then out[i.itemID] = (out[i.itemID] or 0) + (i.stackCount or 1) end
    end
  end
  return out, slots
end
local bankOpen
local function scanBags()
  if not ns.char or not ns.On("scanBags") then return end
  ns.char.bags = count({ 0, 1, 2, 3, 4, 5 })
  if bankOpen then
    local b, n = count(BANK); if n > 0 then ns.char.bank, ns.char.bankAt = b, time() end
    local s, m = count(SHARED); if m > 0 then ns.db.warband = s end
  end
  ns.Changed()
end

-- Auctionator -------------------------------------------------------------
-- Copied into our own saved file so the app can read it.
local function saveScan()
  if not ns.char then return end
  local out, n = {}, 0
  for id in pairs(ns.data.items) do
    local p, age = ns.Scanned(id)
    if p and age and age <= 7 then out[id] = { p, age }; n = n + 1 end
  end
  if n > 0 then ns.db.scan[ns.char.faction or "Neutral"] = { at = time(), scanned = ns.db.scannedAt, prices = out } end
end

-- buying: fills in the plan as you go --------------------------------------
local pending
local AH = C_AuctionHouse
hooksecurefunc(AH, "ConfirmCommoditiesPurchase", function(id, n) pending = { id, n } end)
if AH.PlaceBid then
  local bids = {}
  hooksecurefunc(AH, "PlaceBid", function(auction) 
    local i = AH.GetAuctionInfoByID and AH.GetAuctionInfoByID(auction)
    if i and i.itemKey then bids[auction] = i.itemKey.itemID end
  end)
  ns.BidItem = function(auction) local id = bids[auction]; bids[auction] = nil; return id end
end

-- auction mail: sales and purchases ---------------------------------------
-- Every mail is counted once. It is recognised by what it says and when it will expire.
local function entry(list, key, expires, used)
  for _, e in ipairs(list) do if e.k == key and math.abs(e.x - expires) < 120 and not used[e] then used[e] = true; return e end end
end
-- Auctions that ran out or were cancelled come back without an invoice, so they are known by the subject.
local function pattern(s) return "^" .. s:gsub("[%^%$%(%)%.%[%]%*%+%-%?]", "%%%0"):gsub("%%%d?%%?%$?s", "(.+)") end
local BACK
local function readReturned(i, used, seen)
  local _, _, _, subject, _, _, left = GetInboxHeaderInfo(i)
  if not subject or secret(subject) then return end
  BACK = BACK or { expired = pattern(AUCTION_EXPIRED_MAIL_SUBJECT or "Auction expired: %s"), cancelled = pattern(AUCTION_REMOVED_MAIL_SUBJECT or "Auction canceled: %s") }
  for kind, p in pairs(BACK) do
    local name = subject:match(p)
    if name then
      local _, id, _, n = GetInboxItem(i, 1)
      n = n or tonumber(name:match("%((%d+)%)$")) or 1
      local key, expires = table.concat({ ns.charKey, kind, name, n }, "|"), time() + (left or 30) * 86400
      if not entry(seen, key, expires, used) then
        local e = { k = key, x = expires }
        seen[#seen + 1], used[e] = e, true
        ns.db.expired[#ns.db.expired + 1] = { t = time(), who = ns.char.name, name = (name:gsub("%s*%(%d+%)$", "")), id = id, n = n, dep = id and ns.db.deposit[id] and ns.db.deposit[id] * n or nil, cancelled = kind == "cancelled" or nil }
      end
      return
    end
  end
end
local function readMail()
  if not ns.char or not ns.On("trackProfit") then return end
  local used, seen = {}, ns.db.seen
  for i = 1, GetInboxNumItems() do
    local kind, name, _, bid, _, _, cut, _, _, _, n = GetInboxInvoiceInfo(i)
    if not kind then readReturned(i, used, seen) end
    if kind == "seller" or kind == "buyer" then
      local id, have = nil, nil
      if kind == "buyer" then local _, item, _, c = GetInboxItem(i, 1); id, have = item, c end
      local left = select(7, GetInboxHeaderInfo(i)) or 30
      local key, expires = table.concat({ ns.charKey, kind, name or "?", bid or 0, n or have or 1 }, "|"), time() + left * 86400
      if not entry(seen, key, expires, used) then
        local e = { k = key, x = expires }
        seen[#seen + 1], used[e] = e, true
        local row = { t = time(), who = ns.char.name, name = name, id = id, n = math.max(1, n and n > 0 and n or have or 1), gold = bid or 0, cut = cut or 0 }
        table.insert(kind == "seller" and ns.db.sales or ns.db.buys, row)
      end
    end
  end
  ns.Changed()
end
local function tidy()
  local function keep(list, f) local o = {}; for _, e in ipairs(list) do if f(e) then o[#o + 1] = e end end; return o end
  ns.db.seen = keep(ns.db.seen, function(e) return e.x > time() - 86400 end)
  for _, k in ipairs({ "sales", "buys", "expired" }) do ns.db[k] = keep(ns.db[k], function(e) return e.t > time() - 180 * 86400 end) end
end

local byName
local function idOf(row)
  if row.id then return row.id end
  if not byName then byName = {}; for id, d in pairs(ns.data.items) do byName[d.n] = id end end
  row.id = byName[row.name]
  return row.id
end
-- Sales since a time, by item, each with what the sold items cost: what you paid, or the materials, or today's price.
function ns.Profit(since)
  local paid = {}
  for _, b in ipairs(ns.db.buys) do local id = idOf(b); if id then local a = paid[id] or { 0, 0 }; paid[id] = a; a[1], a[2] = a[1] + b.n, a[2] + b.gold end end
  local made = {}
  for spell, r in pairs(ns.data.recipes) do if ns.db.crafted[spell] then made[r.p] = r end end
  local function cost(id, depth)
    depth = depth or 0
    if made[id] and depth < 6 then local t = 0; for i = 1, #made[id].r, 2 do local m = made[id].r[i]; local a = paid[m]
      local p = a and a[2] / a[1] or made[m] and cost(m, depth + 1) or ns.Price(m); if not p then return end; t = t + p * made[id].r[i + 1] end; return t / made[id].q end
    local a = paid[id]; if a then return a[2] / a[1] end
  end
  local rows, by, sum = {}, {}, { sales = 0, cut = 0, cost = 0, spent = 0, known = 0 }
  for _, s in ipairs(ns.db.sales) do if s.t >= since then
    local id = idOf(s); local k = id or s.name
    local r = by[k]; if not r then r = { id = id, name = s.name, n = 0, net = 0 }; by[k] = r; rows[#rows + 1] = r end
    r.n, r.net = r.n + s.n, r.net + s.gold - s.cut
    sum.sales, sum.cut = sum.sales + s.gold, sum.cut + s.cut
  end end
  for _, b in ipairs(ns.db.buys) do if b.t >= since then sum.spent = sum.spent + b.gold end end
  for _, e in ipairs(ns.db.expired) do if e.t >= since then sum.lost = (sum.lost or 0) + (e.dep or 0) end end
  for _, r in ipairs(rows) do local c = r.id and cost(r.id); if c then r.cost = c * r.n; sum.cost = sum.cost + r.cost; sum.known = sum.known + r.net end end
  sum.profit = sum.known - sum.cost - (sum.lost or 0)
  table.sort(rows, function(a, b) return a.net > b.net end)
  return rows, sum
end

-- Merchant's Favor vendors ------------------------------------------------
-- Opening one saves which recipes it sells and for how much. Those prices replace the list that comes with the app.
local FAVOR = 3402
local told = {}
local function merchantItem(i)
  if GetMerchantItemID then return GetMerchantItemID(i) end
  local link = GetMerchantItemLink(i)
  return link and tonumber(link:match("item:(%d+)"))
end
function ns.ReadFavor()
  if not ns.char or not ns.On("readFavor") or not GetMerchantItemCostInfo then return end
  local who, count = UnitName("npc"), GetMerchantNumItems() or 0
  if not who or secret(who) or count == 0 then return end
  local info = C_CurrencyInfo and C_CurrencyInfo.GetCurrencyInfo(FAVOR)
  local favor, r, g, n, whole = info and info.name or "Merchant's Favor", {}, {}, 0, true
  for i = 1, count do
    local id, price, other = merchantItem(i), nil, false
    for k = 1, GetMerchantItemCostInfo(i) or 0 do
      local _, amount, link, currency = GetMerchantItemCostItem(i, k)
      if currency == favor or link and link:find("currency:" .. FAVOR, 1, true) then price = amount else other = true end
    end
    if not id then whole = false -- still loading
    elseif price and price > 0 and not other and select(6, C_Item.GetItemInfoInstant(id)) == 9 then
      local item = C_MerchantFrame.GetItemInfo(i)
      r[id], n = price, n + 1
      if item and (item.price or 0) > 0 then g[id] = item.price end
    end
  end
  if n == 0 then return end
  -- The window can be filtered. Then only some of the recipes show, so keep what was saved about the others.
  if GetMerchantFilter and GetMerchantFilter() ~= (LE_LOOT_FILTER_ALL or 1) then whole = false end
  local old, new = ns.db.favor[who], 0
  for id, p in pairs(r) do if not old or old.r[id] ~= p or (old.g or {})[id] ~= g[id] then new = new + 1 end end
  if old and whole then for id in pairs(old.r) do if not r[id] then new = new + 1 end end end
  if old and not whole then
    for id, p in pairs(old.r) do if not r[id] then r[id], g[id] = p, old.g and old.g[id] end end
    whole = old.all
  end
  ns.db.favor[who] = { r = r, g = g, t = time(), f = ns.char.faction, all = whole or nil }
  if new > 0 then ns.Print(("Saved what %s charges for %d recipe%s. Press Sync to update the app."):format(who, n, n == 1 and "" or "s"))
  elseif not told[who] then ns.Print("Recipe prices from " .. who .. " are up to date.") end
  told[who] = true
  ns.Changed()
end
-- What a listed recipe costs at its vendor: Favor, copper on top. False when the vendor no longer sells it, nil when you haven't looked.
function ns.FavorPrice(o)
  local gone
  for who, s in pairs(ns.db.favor) do
    if s.f == ns.char.faction then
      if s.r[o.i] then return s.r[o.i], s.g and s.g[o.i], who end
      if s.all and who:gsub("’", "'") == (o.w or ""):gsub("’", "'") then gone = true end
    end
  end
  if gone then return false end
end

-- events ------------------------------------------------------------------
local function later(fn, wait) local on; return function() if on then return end; on = true; C_Timer.After(wait, function() on = nil; fn() end) end end
local tools = later(function() ns.ScanCooldowns() end, 1)
local recipes, bags, mail = later(function() ns.ScanRecipes() end, 1), later(scanBags, 0.5), later(readMail, 0.3)
local favor = later(function() ns.ReadFavor() end, 0.3)
local f = CreateFrame("Frame")
local H = {
  TRADE_SKILL_SHOW = recipes, TRADE_SKILL_LIST_UPDATE = recipes, NEW_RECIPE_LEARNED = recipes,
  BAG_UPDATE_DELAYED = function() bags(); tools() end, BAG_UPDATE_COOLDOWN = function() tools() end,
  BANKFRAME_OPENED = function() bankOpen = true; bags() end,
  BANKFRAME_CLOSED = function() bankOpen = nil end,
  MAIL_SHOW = mail, MAIL_INBOX_UPDATE = mail,
  MERCHANT_SHOW = favor, MERCHANT_UPDATE = favor, MERCHANT_FILTER_ITEM_UPDATE = favor,
  PLAYER_LOGOUT = saveScan,
  AUCTION_HOUSE_SHOW = function() ns.atAuction = true; if ns.AuctionOpened then ns.AuctionOpened() end end,
  AUCTION_HOUSE_CLOSED = function() ns.atAuction, pending = nil, nil; if ns.AuctionClosed then ns.AuctionClosed() end end,
  COMMODITY_PURCHASE_SUCCEEDED = function() if pending then ns.Bought(pending[1], pending[2] or 0); pending = nil; ns.Changed() end end,
  COMMODITY_PURCHASE_FAILED = function() pending = nil end,
  AUCTION_HOUSE_PURCHASE_COMPLETED = function(a) local id = ns.BidItem and ns.BidItem(a); if id then ns.Bought(id, 1); ns.Changed() end end,
  UNIT_SPELLCAST_SUCCEEDED = function(_, _, spell)
    if secret(spell) then return end
    local r = ns.data.recipes[spell]
    if not r or r.t or not ns.Knows(ns.char, spell) then return end
    ns.db.crafted[spell] = (ns.db.crafted[spell] or 0) + 1
    local p = ns.Progress(); if p then p.made[r.p] = (p.made[r.p] or 0) + r.q end
    if r.c then C_Timer.After(1.5, ns.ScanCooldowns) end
    ns.Changed()
  end,
}
f:SetScript("OnEvent", function(_, event, ...) if ns.char then H[event](...) end end)
function ns.Start()
  for e in pairs(H) do if e == "UNIT_SPELLCAST_SUCCEEDED" then f:RegisterUnitEvent(e, "player") else f:RegisterEvent(e) end end
  tidy(); bags(); ns.StartAuctions(); ns.ReadVendorPrices()
  if Auctionator and Auctionator.API and Auctionator.API.v1 and Auctionator.API.v1.RegisterForDBUpdate then
    pcall(Auctionator.API.v1.RegisterForDBUpdate, ADDON, function() ns.db.scannedAt = time(); ns.Changed() end)
  end
  C_Timer.After(4, function() ns.ScanCooldowns(); announce() end)
  C_Timer.NewTicker(60, announce)
  if ns.Login then ns.Login() end
end
