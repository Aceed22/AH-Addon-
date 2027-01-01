-- Clicking a craft: opens the profession window at its recipe and makes what the plan still needs.
-- The game starts a craft only on a click, and only once the window has loaded. So with the right window open one
-- click does it all. Otherwise the first click opens the window and puts a Craft button under the cursor for the second.
local _, ns = ...
local T = C_TradeSkillUI
local function secret(v) return issecretvalue and issecretvalue(v) end
ns.craft = {} -- spell, row: what the last click was for; craft: make it too; wait: its window is still opening

-- The recipe this character uses for a row of the plan. Plans from before 1.6 don't name one.
function ns.RecipeFor(row)
  if row.s and ns.Knows(ns.char, row.s) then return row.s end
  if not ns.byProduct then ns.IndexRecipes() end
  for _, spell in ipairs(ns.byProduct[row.id] or {}) do if ns.Knows(ns.char, spell) then return spell end end
  return nil, row.s or (ns.byProduct[row.id] or {})[1]
end
local function isOpen(prof)
  if T.IsTradeSkillReady and not T.IsTradeSkillReady() then return false end
  if (T.IsTradeSkillLinked and T.IsTradeSkillLinked()) or (T.IsTradeSkillGuild and T.IsTradeSkillGuild()) then return false end
  return ns.ProfessionOpen() == prof
end
-- How many times it can be made from what is in the bags, and the first material that runs short.
local function possible(r)
  local most, short = math.huge, nil
  for i = 1, #r.r, 2 do
    local id, q = r.r[i], r.r[i + 1]
    local have = C_Item.GetItemCount(id) or 0
    if secret(have) then return math.huge end
    local k = math.floor(have / q)
    if k < most then most, short = k, { id, q - have } end
  end
  return most, short
end
-- Something the recipe has to be near, such as a crafting table, that isn't there.
local function missing(spell)
  if not T.GetRecipeRequirements then return end
  local ok, list = pcall(T.GetRecipeRequirements, spell)
  if ok and type(list) == "table" then for _, q in ipairs(list) do if q.met == false and q.name and not secret(q.name) then return q.name end end end
end
local function names(spell)
  local o = {}
  for _, c in pairs(ns.db.chars) do if c.faction == ns.char.faction and ns.Knows(c, spell) then o[#o + 1] = c.name end end
  table.sort(o); return table.concat(o, " or ")
end

local function left(row)
  local p = ns.Progress()
  return p and row.n and not p.done["c" .. row.id] and math.max(0, row.n - (p.made[row.id] or 0)) or 0
end
-- The next thing in the plan this character can make.
local function nextRow(after)
  local seen = false
  for _, row in ipairs(ns.data.plan and ns.data.plan.craft or {}) do
    if seen and left(row) > 0 then local spell = ns.RecipeFor(row); if spell and not ns.data.recipes[spell].t then return row end end
    if row == after then seen = true end
  end
end

-- a small bar in front of the profession window -------------------------------
local bar
local function build()
  local W = ns.W; local C = W.C
  bar = CreateFrame("Frame", "AuctionTimingCraftBar", UIParent); bar:SetSize(560, 62); bar:SetFrameStrata("DIALOG"); bar:SetClampedToScreen(true); bar:SetMovable(true); bar:EnableMouse(true); bar:Hide()
  W.Box(bar, C.bg, .97); W.Box(bar, C.line, 1, "BORDER", "Ring")
  bar:RegisterForDrag("LeftButton"); bar:SetScript("OnDragStart", function() bar:StartMoving() end); bar:SetScript("OnDragStop", function() bar:StopMovingOrSizing() end)
  bar.icon = W.Icon(bar, 38); bar.icon:SetPoint("LEFT", 12, 0)
  bar.title = W.Text(bar, 14, C.ink, "Bold"); bar.title:SetPoint("TOPLEFT", 60, -13); bar.title:SetPoint("RIGHT", -210, 0)
  bar.sub = W.Text(bar, 12, C.mut); bar.sub:SetPoint("TOPLEFT", 60, -33); bar.sub:SetPoint("RIGHT", -210, 0)
  bar.back = W.Button(bar, "Plan", 70, function() bar:Hide(); ns.craft = {}; ns.Show() end); bar.back:SetPoint("RIGHT", -12, 0)
  bar.go = W.Button(bar, "Craft", 110, function() local c = ns.craft; if c.row then ns.OpenCraft(c.after or c.row, true) end end); bar.go:SetPoint("RIGHT", -90, 0)
end
-- Puts the Craft button where the mouse already is.
local function placeBar()
  if not bar then build() end
  local x, y = GetCursorPosition(); local k = UIParent:GetEffectiveScale()
  bar:ClearAllPoints(); bar:SetPoint("CENTER", UIParent, "BOTTOMLEFT", x / k - 135, y / k)
end
function ns.CraftBar()
  local c = ns.craft
  if not c.row then if bar then bar:Hide() end return end
  if not bar then build() end
  local row, n = c.row, left(c.row); c.after = nil
  if c.craft and n == 0 then local r = nextRow(c.row); if r then c.after, row, n = r, r, left(r) end end
  bar.icon:SetItem(row.id); bar.title:SetText((n > 0 and BreakUpLargeNumbers(n) .. " × " or "") .. ns.Name(row.id))
  bar.sub:SetText(c.wait and "Opening the window…" or c.after and "Next in your plan" or c.craft and (n == 0 and "All made" or row.n and n < row.n and BreakUpLargeNumbers(row.n - n) .. " of " .. BreakUpLargeNumbers(row.n) .. " made" or "Ready to craft") or "Recipe open")
  bar.go:SetShown(c.craft and n > 0 or false); bar:Show()
end

-- row: { id, s }, or a row of the plan; craft: true to make it, otherwise it only shows the recipe.
function ns.OpenCraft(row, craft)
  local spell, other = ns.RecipeFor(row)
  if not spell then
    local who = other and names(other) or ""
    return ns.Print(who ~= "" and ("%s is made by %s. Log in to that character to craft it."):format(ns.Name(row.id), who) or ("%s doesn’t know how to make %s. Open your profession window once if you have just learned it."):format(ns.char.name, ns.Name(row.id)))
  end
  local r = ns.data.recipes[spell]
  if r.t then return ns.Print(("Use the %s from your bags: the game doesn’t let an addon use items for you."):format(ns.Name(r.t))) end
  if not (bar and bar:IsShown()) then placeBar() end
  ns.HideWindow()
  if not isOpen(r.f) then
    local c = { spell = spell, row = row, craft = craft, wait = true }
    ns.craft = c; ns.CraftBar()
    T.OpenTradeSkill(ns.ProfessionLine(r.f))
    C_Timer.After(3, function()
      if ns.craft ~= c or not c.wait then return end
      ns.craft = {}; ns.CraftBar()
      ns.Print(("The game didn’t open the window. Open %s yourself, then click again."):format(ns.char.profs[r.f].name or r.f))
    end)
    return
  end
  ns.craft = { spell = spell, row = row, craft = craft }
  T.OpenRecipe(spell); ns.CraftBar()
  if not craft then return end
  local n = left(row)
  if n == 0 then return ns.Print(("You’ve made all the %s in your plan."):format(ns.Name(row.id))) end
  local wait = r.c and (ns.char.cd[spell] or 0) - time() or 0
  if wait > 0 then return ns.Print(("%s is ready in %s."):format(r.n, ns.Left(wait))) end
  local times, can, short = r.c and 1 or math.ceil(n / r.q), possible(r)
  if can < 1 then return ns.Print(("You need %d more %s in your bags to make %s."):format(short[2], ns.Name(short[1]), ns.Name(row.id))) end
  local near = missing(spell)
  if near then return ns.Print(("You have to be next to this to make %s: %s."):format(ns.Name(row.id), near)) end
  local now = math.min(times, can)
  if now < times then ns.Print(("Your bags hold enough for %d of the %d crafts."):format(now, times)) end
  T.CraftRecipe(spell, now, {})
end
function ns.CraftHint(row, craft)
  local spell = ns.RecipeFor(row)
  if spell and not ns.data.recipes[spell].t then return craft and "Click to open the recipe and craft it" or "Click to open the recipe" end
end

local f = CreateFrame("Frame")
f:RegisterEvent("TRADE_SKILL_SHOW"); f:RegisterEvent("TRADE_SKILL_LIST_UPDATE"); f:RegisterEvent("TRADE_SKILL_CLOSE")
f:SetScript("OnEvent", function(_, event)
  local c = ns.craft
  -- Changing from one profession to another closes the first window on the way.
  if event == "TRADE_SKILL_CLOSE" then if c.row and not c.wait then ns.craft = {}; ns.CraftBar() end return end
  if c.wait and isOpen(ns.data.recipes[c.spell].f) then c.wait = nil; T.OpenRecipe(c.spell); ns.CraftBar() end
end)
