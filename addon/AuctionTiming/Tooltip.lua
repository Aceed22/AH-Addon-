-- Extra lines on item tooltips. Each part has its own switch in Settings.
local _, ns = ...
local SAND, TEXT, LOW, HIGH = { 1, .85, .54 }, { .9, .94, .94 }, { .45, .71, 1 }, { 1, .58, .5 }
local function line(t, a, b, c) c = c or TEXT; t:AddDoubleLine(a, b, .64, .72, .73, c[1], c[2], c[3]) end

function ns.TooltipLines(t, id)
  local d = ns.data.items[id]
  local started
  local function start() if not started then started = true; t:AddLine(" "); t:AddLine("Auction Timing", SAND[1], SAND[2], SAND[3]) end end
  if d and ns.On("tipDays") and d.b then
    start(); line(t, "Best time to buy", d.b, LOW); line(t, "Best time to sell", d.s, HIGH)
  end
  if ns.On("tipPrices") then
    local now, scan = ns.Price(id)
    if now and (d or scan) then
      start(); line(t, scan and "Price now (your scan)" or "Price now", ns.Money(now), d and d.lo and now <= d.lo and { .44, .83, .6 } or nil)
      if d and d.lo then line(t, "Good price to buy", ns.Money(d.lo) .. " or less"); line(t, "Good price to sell", ns.Money(d.hi) .. " or more") end
    end
  end
  if ns.On("tipCraft") then
    local best, mine, at
    for _, spell in ipairs(ns.byProduct and ns.byProduct[id] or {}) do
      local p = ns.CraftProfit(ns.data.recipes[spell])
      if p and (not best or p > best) then best = p end; at = at or ns.data.recipes[spell].st
      for _, c in pairs(ns.db.chars) do if c.faction == ns.char.faction and ns.Knows(c, spell) then mine = mine and (mine .. ", " .. c.name) or c.name end end
    end
    if best then start(); line(t, "Craft profit, each", ns.Money(best), best > 0 and { .44, .83, .6 } or HIGH) end
    if mine then line(t, "Can be made by", mine) end
    if best and at then line(t, "Made at", at) end
  end
  if ns.On("tipOwned") and d then
    local n, who = ns.Owned(id)
    if n > 0 and #who > 0 then
      start(); local s = {}
      for i = 1, math.min(4, #who) do s[i] = who[i][1] .. " " .. who[i][2] end
      line(t, "You own " .. n, table.concat(s, ", "))
    end
  end
end

function ns.IndexRecipes()
  ns.byProduct = {}
  for spell, r in pairs(ns.data.recipes) do local l = ns.byProduct[r.p] or {}; ns.byProduct[r.p] = l; l[#l + 1] = spell end
end
TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Item, function(t, data)
  if not ns.char or not ns.On("tooltips") or (t ~= GameTooltip and t ~= ItemRefTooltip) then return end
  local id = data and data.id
  if not id or (issecretvalue and issecretvalue(id)) then return end
  if not ns.byProduct then ns.IndexRecipes() end
  ns.TooltipLines(t, id)
end)
