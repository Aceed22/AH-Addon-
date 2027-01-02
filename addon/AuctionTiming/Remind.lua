-- Tells you in the game when it is time to buy an item on the shopping list that you switched a reminder on for.
local ADDON, ns = ...
local W = ns.W; local C = W.C
local MAX, toast = 4
-- Reminders belong to the item, so they stay on when a plan changes or another plan needs the same item.
function ns.Reminded(row) return ns.db.remind[row.id] and true or false end
local function key(row) return row.plan.id .. "|" .. row.key end
-- When the row can first be bought, within the hours you play. 0: any day.
local function start(row) return row.at or row.from or 0 end
function ns.Due(row) return start(row) <= time() end
function ns.SetReminder(rows, on)
  for _, r in ipairs(rows) do
    ns.db.remind[r.id] = on or nil
    -- Already time to buy: you are looking at it, so the next reminder comes when you log in again.
    if on and ns.Due(r) then ns.db.rang[key(r)] = time() end
  end
  if toast and not on then toast:Hide() end
  ns.Changed()
end

local function build()
  local t = CreateFrame("Frame", "AuctionTimingReminder", UIParent); toast = t
  t:SetSize(380, 120); t:SetPoint("TOP", 0, -120); t:SetFrameStrata("DIALOG"); t:SetClampedToScreen(true); t:SetMovable(true); t:EnableMouse(true)
  t:RegisterForDrag("LeftButton"); t:SetScript("OnDragStart", function() t:StartMoving() end); t:SetScript("OnDragStop", function() t:StopMovingOrSizing() end)
  W.Box(t, C.bg, .97); W.Box(t, C.sand, 1, "BORDER", "Ring")
  t.title = W.Text(t, 20, C.sand, "Title"); t.title:SetPoint("TOPLEFT", 16, -12); t.title:SetText("Time to buy")
  t.lines = {}
  for i = 1, MAX do
    local l = { icon = W.Icon(t, 32), title = W.Text(t, 14, C.ink, "Bold"), sub = W.Text(t, 12, C.mut) }; t.lines[i] = l
    l.icon:SetPoint("TOPLEFT", 16, -2 - i * 40); l.title:SetPoint("TOPLEFT", 56, -4 - i * 40); l.title:SetPoint("RIGHT", -14, 0); l.sub:SetPoint("TOPLEFT", 56, -21 - i * 40); l.sub:SetPoint("RIGHT", -14, 0)
  end
  t.more = W.Text(t, 12, C.mut)
  t.open = W.Button(t, "Open shopping list", 170, function() t:Hide(); ns.Show("shop") end); t.open:SetPoint("BOTTOMLEFT", 16, 12)
  t.close = W.Button(t, "Close", 90, function() t:Hide() end, true); t.close:SetPoint("BOTTOMRIGHT", -16, 12)
  t:Hide()
end
local function show(rows)
  if not toast then build() end
  for i, l in ipairs(toast.lines) do
    local r = rows[i]; l.icon:SetShown(r ~= nil); l.title:SetShown(r ~= nil); l.sub:SetShown(r ~= nil)
    if r then
      local now, scan = ns.Price(r.id)
      l.icon:SetItem(r.id); l.title:SetText(BreakUpLargeNumbers(ns.LeftToBuy(r)) .. " × " .. ns.Name(r.id))
      l.sub:SetText((r.to and r.to <= time() and "Its best time has passed. " or "") .. "Pay up to " .. ns.Money(r.max) .. (now and (scan and " · scan: " or " · now: ") .. ns.Money(now) or ""))
      l.sub:SetTextColor(unpack(now and (now <= r.max and C.good or C.hi) or C.mut))
    end
  end
  local n, more = math.min(#rows, MAX), #rows - MAX
  toast.more:SetShown(more > 0); toast.more:SetText(more > 0 and ("and %d more on your shopping list"):format(more) or ""); toast.more:SetPoint("TOPLEFT", 16, -44 - n * 40)
  toast:SetHeight(96 + n * 40 + (more > 0 and 20 or 0)); toast:Show()
  local names = {}; for i = 1, n do names[i] = ns.Name(rows[i].id) end
  ns.Print("time to buy " .. table.concat(names, ", ") .. (more > 0 and (" and %d more"):format(more) or "") .. ". Type /at to see your shopping list.")
  if ns.On("buySound") then PlaySound(SOUNDKIT and SOUNDKIT.READY_CHECK or 8960) end
end

-- login: also bring up what you were told about before and still haven't bought.
function ns.CheckReminders(login)
  if not ns.char or not next(ns.db.remind) then return end
  local house = ns.data.house
  if house and house ~= "Neutral" and ns.char.faction and house ~= ns.char.faction then return end -- this character can't buy there
  if InCombatLockdown and InCombatLockdown() then ns.remindLate = ns.remindLate or login; return end -- the next check, a minute later, shows it
  login = login or ns.remindLate; ns.remindLate = nil
  local rows, seen = {}, {}
  for _, plan in ipairs(ns.Going()) do for _, r in ipairs(plan.buy) do
    if ns.Reminded(r) and ns.Due(r) and ns.LeftToBuy(r) > 0 and (login or not ns.db.rang[key(r)]) then
      ns.db.rang[key(r)] = time()
      if not seen[r.id] then seen[r.id] = true; rows[#rows + 1] = r end
    end
  end end
  if #rows > 0 then show(rows) end
end
function ns.StartReminders()
  for k, t in pairs(ns.db.rang) do if t < time() - 60 * 86400 then ns.db.rang[k] = nil end end
  -- A /reload is not a login: it only brings up what is new.
  C_Timer.After(5, function() ns.CheckReminders(not ns.reloaded) end)
  C_Timer.NewTicker(60, function() ns.CheckReminders() end)
end
