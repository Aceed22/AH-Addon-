-- Building blocks for the window: the app's colours and type, with the game's own icons.
local _, ns = ...
local MEDIA = "Interface\\AddOns\\AuctionTiming\\media\\"
local C = { bg = { .055, .102, .114 }, pan = { .082, .153, .173 }, pan2 = { .11, .2, .224 }, line = { .17, .275, .298 }, sea = { .047, .353, .4 }, seaLit = { .07, .45, .5 },
  ink = { .93, .96, .96 }, mut = { .64, .72, .73 }, sand = { 1, .85, .54 }, lo = { .45, .71, 1 }, hi = { 1, .58, .5 }, good = { .44, .83, .6 } }
local W = { C = C }
ns.W = W

function W.Box(parent, colour, alpha, layer, file)
  local t = parent:CreateTexture(nil, layer or "BACKGROUND")
  t:SetTexture(MEDIA .. (file or "Round"))
  t:SetTextureSliceMargins(20, 20, 20, 20); t:SetTextureSliceMode(Enum.UITextureSliceMode.Stretched)
  t:SetVertexColor(colour[1], colour[2], colour[3], alpha or 1)
  t:SetAllPoints()
  return t
end
function W.Flat(parent, colour, alpha, layer)
  local t = parent:CreateTexture(nil, layer or "BACKGROUND")
  t:SetColorTexture(colour[1], colour[2], colour[3], alpha or 1)
  return t
end
function W.Text(parent, size, colour, font, align)
  local t = parent:CreateFontString(nil, "OVERLAY")
  t:SetFont(MEDIA .. (font or "Body") .. ".ttf", size, "")
  t:SetTextColor(unpack(colour or C.ink)); t:SetJustifyH(align or "LEFT"); t:SetWordWrap(false)
  return t
end
function W.Hint(f, title, body)
  f:HookScript("OnEnter", function(self)
    GameTooltip:SetOwner(self, "ANCHOR_TOP"); GameTooltip:AddLine(title, unpack(C.sand))
    if body then GameTooltip:AddLine(body, .93, .96, .96, true) end
    GameTooltip:Show()
  end)
  f:HookScript("OnLeave", function() GameTooltip:Hide() end)
end

function W.Button(parent, label, width, onClick, quiet)
  local b = CreateFrame("Button", nil, parent)
  b:SetSize(width, 30)
  b.back = W.Box(b, quiet and C.pan2 or C.seaLit)
  b.text = W.Text(b, 13, C.ink, "Bold", "CENTER"); b.text:SetPoint("CENTER"); b.text:SetText(label)
  b:SetScript("OnEnter", function(s) s.back:SetVertexColor(.1, .55, .6) end)
  b:SetScript("OnLeave", function(s) s.back:SetVertexColor(unpack(quiet and C.pan2 or C.seaLit)) end)
  b:SetScript("OnClick", onClick)
  function b:Enable2(on) self:SetEnabled(on); self:SetAlpha(on and 1 or .4) end
  return b
end

-- An on/off switch with a label and a line of help.
function W.Switch(parent, label, help, get, set)
  local b = CreateFrame("Button", nil, parent)
  b:SetHeight(help and 46 or 32)
  b.title = W.Text(b, 14, C.ink, "Bold"); b.title:SetPoint("TOPLEFT", 58, help and -5 or -8); b.title:SetText(label)
  if help then b.help = W.Text(b, 12, C.mut); b.help:SetPoint("TOPLEFT", 58, -24); b.help:SetText(help) end
  local track = CreateFrame("Frame", nil, b); track:SetSize(42, 22); track:SetPoint("TOPLEFT", 6, -6)
  local back = W.Box(track, C.line)
  local knob = track:CreateTexture(nil, "OVERLAY"); knob:SetTexture(MEDIA .. "Dot"); knob:SetSize(16, 16)
  function b:Draw()
    local on = get(); knob:ClearAllPoints()
    knob:SetPoint(on and "RIGHT" or "LEFT", on and -3 or 3, 0)
    back:SetVertexColor(unpack(on and C.seaLit or C.line)); knob:SetVertexColor(unpack(on and C.sand or C.mut))
  end
  b:SetScript("OnClick", function(s) set(not get()); s:Draw(); PlaySound(SOUNDKIT and SOUNDKIT.IG_MAINMENU_OPTION_CHECKBOX_ON or 856) end)
  return b
end

-- Item icon with a border in the item's quality colour; shows the item's tooltip.
function W.Icon(parent, size)
  local f = CreateFrame("Button", nil, parent); f:SetSize(size, size)
  f.tex = f:CreateTexture(nil, "ARTWORK"); f.tex:SetPoint("TOPLEFT", 2, -2); f.tex:SetPoint("BOTTOMRIGHT", -2, 2); f.tex:SetTexCoord(.07, .93, .07, .93)
  f.edge = W.Flat(f, C.line, 1, "BACKGROUND"); f.edge:SetAllPoints()
  function f:SetItem(id)
    self.id = id; self.tex:SetTexture(ns.Icon(id)); self.edge:SetColorTexture(ns.Quality(id))
  end
  function f:SetTexture(t) self.id = nil; self.tex:SetTexture(t); self.edge:SetColorTexture(unpack(C.line)) end
  f:SetScript("OnEnter", function(s) if s.id then GameTooltip:SetOwner(s, "ANCHOR_RIGHT"); GameTooltip:SetItemByID(s.id); GameTooltip:Show() end end)
  f:SetScript("OnLeave", function() GameTooltip:Hide() end)
  f:SetScript("OnClick", function(s) if s.id and IsModifiedClick("CHATLINK") then local _, link = C_Item.GetItemInfo(s.id); if link then ChatEdit_InsertLink(link) end end end)
  return f
end

-- A scrolling column of rows. Fill it with list:Start(), then list:Row{}, list:Head(), list:Note(), then list:Stop().
function W.List(parent)
  local s = CreateFrame("ScrollFrame", nil, parent)
  local body = CreateFrame("Frame", nil, s); body:SetSize(1, 1); s:SetScrollChild(body)
  local thumb = W.Flat(s, C.seaLit, .9, "OVERLAY"); thumb:SetWidth(4)
  local rows, heads, notes, y, nr, nh, nn = {}, {}, {}, 0, 0, 0, 0
  local function bar()
    local h, max = s:GetHeight(), math.max(0, y - s:GetHeight())
    if max <= 0 then thumb:Hide() return end
    local size = math.max(24, h * h / y)
    thumb:Show(); thumb:SetHeight(size); thumb:ClearAllPoints()
    thumb:SetPoint("TOPRIGHT", s, "TOPRIGHT", 0, -(h - size) * s:GetVerticalScroll() / max)
  end
  s:EnableMouseWheel(true)
  s:SetScript("OnMouseWheel", function(_, d)
    s:SetVerticalScroll(math.min(math.max(0, y - s:GetHeight()), math.max(0, s:GetVerticalScroll() - d * 56))); bar()
  end)
  function s:Start() y, nr, nh, nn = 0, 0, 0, 0; body:SetWidth(self:GetWidth() - 12) end
  function s:Stop()
    for i = nr + 1, #rows do rows[i]:Hide() end
    for i = nh + 1, #heads do heads[i]:Hide() end
    for i = nn + 1, #notes do notes[i]:Hide() end
    body:SetHeight(math.max(1, y))
    self:SetVerticalScroll(math.min(self:GetVerticalScroll(), math.max(0, y - self:GetHeight()))); bar()
  end
  function s:Head(text, right)
    nh = nh + 1
    local h = heads[nh]
    if not h then
      h = CreateFrame("Frame", nil, body); h:SetHeight(30); heads[nh] = h
      h.a = W.Text(h, 18, C.sand, "Title"); h.a:SetPoint("BOTTOMLEFT", 2, 6)
      h.b = W.Text(h, 12, C.mut, "Body", "RIGHT"); h.b:SetPoint("BOTTOMRIGHT", -4, 7)
    end
    y = y + (y > 0 and 10 or 0)
    h:ClearAllPoints(); h:SetPoint("TOPLEFT", 0, -y); h:SetPoint("TOPRIGHT", 0, -y); h.a:SetText(text); h.b:SetText(right or ""); h:Show()
    y = y + 32
  end
  function s:Note(text, colour)
    nn = nn + 1
    local t = notes[nn]
    if not t then t = W.Text(body, 13, C.mut); t:SetWordWrap(true); t:SetSpacing(3); notes[nn] = t end
    t:ClearAllPoints(); t:SetPoint("TOPLEFT", 4, -y - 4); t:SetWidth(body:GetWidth() - 12); t:SetTextColor(unpack(colour or C.mut)); t:SetText(text); t:Show()
    y = y + t:GetStringHeight() + 14
  end
  -- An amount you can type over. It saves as you type; an empty box goes back to the plan's amount.
  local function amount(r)
    local e = CreateFrame("EditBox", nil, r); e:SetSize(58, 28); e:SetPoint("LEFT", 52, 0)
    W.Box(e, C.bg)
    e:SetAutoFocus(false); e:SetNumeric(true); e:SetMaxLetters(5); e:SetJustifyH("CENTER")
    e:SetFont(MEDIA .. "Bold.ttf", 14, ""); e:SetTextColor(unpack(C.sand))
    e:SetScript("OnEditFocusGained", function(s) s.now = s.qty; s:HighlightText() end)
    e:SetScript("OnEditFocusLost", function(s) s.now = nil; s:HighlightText(0, 0); ns.Changed() end)
    e:SetScript("OnTextChanged", function(s, typed) if typed and s.now then s.now.set(tonumber(s:GetText())) end end)
    e:SetScript("OnEnterPressed", function(s) s:ClearFocus() end); e:SetScript("OnEscapePressed", function(s) s:ClearFocus() end)
    W.Hint(e, "How many to buy", "Type a different amount to change it. Empty the box to go back to the plan’s amount. Auctionator gets this as the quantity.")
    return e
  end
  -- o: item or icon, title, sub, a, b (right side, two lines), aColour, done, onCheck, onClick, frac (0..1 bar), hint, more (a third line), qty ({key, n, set}: an amount to edit), bell ({on, hint, set}: a reminder switch)
  function s:Row(o)
    nr = nr + 1
    local r = rows[nr]
    if not r then
      r = CreateFrame("Button", nil, body); r:SetHeight(50); rows[nr] = r
      r.back = W.Box(r, C.pan)
      r.icon = W.Icon(r, 36); r.icon:SetPoint("LEFT", 8, 0)
      r.title = W.Text(r, 14, C.ink, "Bold"); r.sub = W.Text(r, 12, C.mut); r.more = W.Text(r, 12, C.mut)
      r.a = W.Text(r, 14, C.ink, "Bold", "RIGHT"); r.b = W.Text(r, 12, C.mut, "Body", "RIGHT")
      r.title:SetPoint("TOPLEFT", 54, -8); r.sub:SetPoint("TOPLEFT", 54, -27)
      r.title:SetPoint("RIGHT", r.a, "LEFT", -10, 0); r.sub:SetPoint("RIGHT", r.b, "LEFT", -10, 0)
      r.bar = W.Flat(r, C.good, 1, "ARTWORK"); r.bar:SetHeight(3); r.bar:SetPoint("BOTTOMLEFT", 54, 3)
      r.check = CreateFrame("Button", nil, r); r.check:SetSize(26, 26); r.check:SetPoint("RIGHT", -10, 0)
      r.check.ring = W.Box(r.check, C.mut, 1, "ARTWORK", "Ring"); r.check.ring:ClearTextureSlice()
      r.check.tick = r.check:CreateTexture(nil, "OVERLAY"); r.check.tick:SetTexture("Interface\\Buttons\\UI-CheckBox-Check"); r.check.tick:SetAllPoints()
      W.Hint(r.check, "Done", "Tick this yourself if the addon didn’t see it.")
      r.bell = W.Icon(r, 26); r.bell:SetPoint("RIGHT", -42, 0); r.bell:SetTexture("Interface\\Icons\\INV_Misc_Bell_01")
      r.bell:SetScript("OnEnter", function(b) GameTooltip:SetOwner(b, "ANCHOR_TOP"); GameTooltip:AddLine(r.bellOn and "Reminder on" or "Reminder off", unpack(C.sand)); GameTooltip:AddLine(r.bellHint or "", .93, .96, .96, true); GameTooltip:Show() end)
      r:SetScript("OnEnter", function(self) self.back:SetVertexColor(unpack(C.pan2)); if self.hint then GameTooltip:SetOwner(self, "ANCHOR_CURSOR"); GameTooltip:AddLine(self.hint, .93, .96, .96, true); GameTooltip:Show() end end)
      r:SetScript("OnLeave", function(self) self.back:SetVertexColor(unpack(C.pan)); GameTooltip:Hide() end)
    end
    r:ClearAllPoints(); r:SetPoint("TOPLEFT", 0, -y); r:SetPoint("TOPRIGHT", 0, -y); r:Show()
    if o.item then r.icon:SetItem(o.item) else r.icon:SetTexture(o.icon or 134400) end
    r.title:SetText(o.title or ""); r.sub:SetText(o.sub or ""); r.a:SetText(o.a or ""); r.b:SetText(o.b or "")
    r.a:SetTextColor(unpack(o.aColour or C.ink)); r.title:SetTextColor(unpack(o.titleColour or C.ink))
    if o.qty and not r.qty then r.qty = amount(r) end
    if r.qty then
      if r.qty.now and (not o.qty or r.qty.now.key ~= o.qty.key) then r.qty:ClearFocus() end -- this row now shows another item
      r.qty.qty = o.qty; r.qty:SetShown(o.qty ~= nil)
      if o.qty and not r.qty.now then r.qty:SetText(tostring(o.qty.n)) end
    end
    local x, high = o.qty and 120 or 54, o.more and 68 or 50
    r:SetHeight(high); r.more:SetShown(o.more ~= nil); r.more:SetText(o.more or ""); r.more:SetPoint("TOPLEFT", x, -45); r.more:SetPoint("RIGHT", -12, 0)
    r.title:SetPoint("TOPLEFT", x, -8); r.sub:SetPoint("TOPLEFT", x, -27)
    local gap = o.bell and -78 or o.onCheck and -46 or -12
    r.a:ClearAllPoints(); r.a:SetPoint("TOPRIGHT", gap, -8); r.b:ClearAllPoints(); r.b:SetPoint("TOPRIGHT", gap, -27)
    r.bell:SetShown(o.bell ~= nil)
    if o.bell then
      r.bellOn, r.bellHint = o.bell.on, o.bell.hint
      r.bell.tex:SetDesaturated(not o.bell.on); r.bell:SetAlpha(o.bell.on and 1 or .45); r.bell.edge:SetColorTexture(unpack(o.bell.on and C.sand or C.line))
      r.bell:SetScript("OnClick", function() o.bell.set(not o.bell.on) end)
    end
    r.check:SetShown(o.onCheck ~= nil); r.check.tick:SetShown(o.done); r.check:SetScript("OnClick", o.onCheck)
    r.bar:SetShown(o.frac ~= nil and o.frac > 0); if o.frac then r.bar:SetWidth(math.max(1, (body:GetWidth() - 110) * math.min(1, o.frac))) end
    r:SetAlpha(o.done and .5 or 1); r.hint = o.hint; r:SetScript("OnClick", o.onClick)
    y = y + high + 4
  end
  function s:Top() self:SetVerticalScroll(0) end
  return s
end
W.MEDIA = MEDIA
