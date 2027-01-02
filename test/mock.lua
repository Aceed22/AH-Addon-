-- A small stand-in for the game client: enough frames, events and APIs to run the addon and dump its window.
unpack = unpack or table.unpack
NOW = 1798848000 + 3600 * 12 -- fixed clock
time = function(t) if t then return os.time(t) end return NOW end
date = function(f, t) return os.date(f, t or NOW) end
function BreakUpLargeNumbers(n) local s = tostring(math.floor(n)); while true do local k; s, k = s:gsub("^(%d+)(%d%d%d)", "%1,%2"); if k == 0 then return s end end end
local frames, all = {}, {}
local R = {}; R.__index = R
local function new(kind, name, parent) local o = setmetatable({ kind = kind, name = name, parent = parent, pts = {}, shown = true, alpha = 1, scripts = {}, kids = {}, w = 0, h = 0 }, R); all[#all + 1] = o; if parent then parent.kids[#parent.kids + 1] = o end; if name then _G[name] = o end; return o end
local PT = { TOPLEFT = { 0, 0 }, TOP = { .5, 0 }, TOPRIGHT = { 1, 0 }, LEFT = { 0, .5 }, CENTER = { .5, .5 }, RIGHT = { 1, .5 }, BOTTOMLEFT = { 0, 1 }, BOTTOM = { .5, 1 }, BOTTOMRIGHT = { 1, 1 } }
function R:SetPoint(p, a, b, x, y)
  assert(PT[p], "bad point " .. tostring(p))
  if type(a) == "number" then a, b, x, y = nil, nil, a, b elseif type(b) == "number" then b, x, y = nil, b, x end
  if a ~= nil then assert(type(a) == "table", "anchor is not a frame") end
  self.pts[p] = { a or self.parent, b or p, x or 0, y or 0 } end
function R:ClearAllPoints() self.pts = {} end
function R:SetAllPoints(o) self.pts = {}; self:SetPoint("TOPLEFT", o or self.parent, "TOPLEFT", 0, 0); self:SetPoint("BOTTOMRIGHT", o or self.parent, "BOTTOMRIGHT", 0, 0) end
function R:SetSize(w, h) self.w, self.h = w, h end
function R:SetWidth(w) self.w = w end function R:SetHeight(h) self.h = h end
function R:Rect(depth) depth = (depth or 0) + 1; assert(depth < 60, "anchor loop")
  if self.kind == "Root" then return 0, 0, self.w, self.h end
  local l, r, t, b, cx, cy
  for p, a in pairs(self.pts) do local x, y, w, h = a[1]:Rect(depth); local q, s = PT[a[2]], PT[p]
    local ax, ay = x + w * q[1] + a[3], y + h * q[2] - a[4]
    if s[1] == 0 then l = ax elseif s[1] == 1 then r = ax else cx = ax end
    if s[2] == 0 then t = ay elseif s[2] == 1 then b = ay elseif p == "CENTER" or p == "LEFT" or p == "RIGHT" then if not (self.pts.TOPLEFT or self.pts.TOPRIGHT) then cy = ay end end end
  local w = l and r and r - l or (self.w > 0 and self.w or self.kind == "FontString" and self:GetStringWidth() or 0)
  local h = t and b and b - t or (self.h > 0 and self.h or self.kind == "FontString" and self:GetStringHeight() or 0)
  if self.scrollOf and self.scrollOf.off then local x, y = self.scrollOf:Rect(depth); return x, y - self.scrollOf.off, w, h end
  local X = l or r and r - w or (cx or 0) - w / 2; local Y = t or b and b - h or (cy or 0) - h / 2
  return X, Y, w, h end
function R:GetWidth() local _, _, w = self:Rect(); return w end
function R:GetHeight() local _, _, _, h = self:Rect(); return h end
function R:Show() local was = self.shown; self.shown = true; if not was and self.scripts.OnShow then self.scripts.OnShow(self) end end
function R:Hide() self.shown = false end
function R:SetShown(v) if v then self:Show() else self:Hide() end end
function R:IsShown() return self.shown end
function R:SetScript(k, f) assert(f == nil or type(f) == "function"); self.scripts[k] = f end
function R:HookScript(k, f) local o = self.scripts[k]; self.scripts[k] = function(...) if o then o(...) end f(...) end end
function R:CreateTexture(n, l) assert(l == nil or ({ BACKGROUND = 1, BORDER = 1, ARTWORK = 1, OVERLAY = 1 })[l]); local t = new("Texture", n, self); t.layer = l or "ARTWORK"; return t end
function R:CreateFontString(n, l) local t = new("FontString", n, self); t.layer = l; t.text = ""; return t end
function R:SetTexture(f) assert(type(f) == "string" or type(f) == "number"); self.file, self.solid = f, nil end
function R:SetColorTexture(r, g, b, a) assert(b); self.solid = { r, g, b, a or 1 }; self.file = nil end
function R:SetVertexColor(r, g, b, a) assert(b); self.colour = { r, g, b, a or 1 } end
function R:SetAlpha(a) self.alpha = a end
function R:SetText(t) if self.kind == "EditBox" then self.value = t; if self.scripts.OnTextChanged then self.scripts.OnTextChanged(self) end return end; self.text = t or "" end
function R:SetFocus() self.focus = true; if self.scripts.OnEditFocusGained then self.scripts.OnEditFocusGained(self) end end
function R:ClearFocus() if self.focus then self.focus = nil; if self.scripts.OnEditFocusLost then self.scripts.OnEditFocusLost(self) end end end
function R:Type(t) self.value = t; self.scripts.OnTextChanged(self, true) end
function box(text) for _, o in ipairs(all) do if o.kind == "EditBox" and o.shown and o.value == text and o.qty then return o end end error("no amount box shows " .. text) end
function texts() local t = {}; for _, o in ipairs(all) do if o.kind == "FontString" and o.parent and o.parent.shown and o.parent.scripts.OnClick or o.kind == "FontString" and o.parent and o.parent.back then if o.parent.shown then t[#t + 1] = tostring(o.text) end end end return table.concat(t, "\n") end
function click(text) for _, o in ipairs(all) do if o.kind == "FontString" and o.text == text and o.parent.scripts.OnClick and o.parent.shown then return o.parent.scripts.OnClick(o.parent) end end error("nothing to click: " .. text) end
function R:GetText() return self.value or "" end
function R:SetFont(f, s, flags) assert(f:find("%.ttf$") and s and flags); self.font, self.size = f, s end
function R:SetTextColor(r, g, b) assert(b); self.colour = { r, g, b } end
function R:SetJustifyH(a) self.align = a end function R:SetWordWrap(v) self.wrap = v end
local function plain(t) return (tostring(t):gsub("|T.-|t", "##"):gsub("|c%x%x%x%x%x%x%x%x", ""):gsub("|r", "")) end
function R:GetStringWidth() return #plain(self.text) * (self.size or 12) * .53 end
function R:GetStringHeight() local n = 1; if self.wrap and self.w > 0 then n = math.max(1, math.ceil(#plain(self.text) * (self.size or 12) * .5 / self.w)) end return n * ((self.size or 12) * 1.3 + 3) end
function R:SetScrollChild(c) c.scrollOf = self; self.child = c; self.off = 0 end
function R:SetVerticalScroll(v) self.off = v end function R:GetVerticalScroll() return self.off or 0 end
function R:RegisterEvent(e) frames[e] = frames[e] or {}; frames[e][self] = true end
function R:RegisterUnitEvent(e) self:RegisterEvent(e) end
function R:SetEnabled() end
for _, k in ipairs({ "SetTextureSliceMargins", "SetDesaturated", "SetTextureSliceMode", "ClearTextureSlice", "SetTexCoord", "EnableMouse", "EnableMouseWheel", "SetFrameStrata", "SetToplevel", "SetClampedToScreen", "SetMovable", "RegisterForDrag", "SetAutoFocus", "SetSpacing", "SetFrameLevel", "SetNumeric", "SetMaxLetters", "HighlightText" }) do R[k] = function() end end
UIParent = new("Root", "UIParent"); UIParent.w, UIParent.h = 820, 580
Minimap = new("Frame", "Minimap", UIParent); Minimap:SetSize(140, 140); Minimap.shown = false
function CreateFrame(k, n, p) return new(k, n, p) end
function fire(e, ...) for f in pairs(frames[e] or {}) do f.scripts.OnEvent(f, e, ...) end end
local timers = {}; local tickers = {}; function tick() for _, f in ipairs(tickers) do f() end run() end; function run() for _ = 1, 20 do local t = timers; timers = {}; if #t == 0 then return end for _, f in ipairs(t) do f() end end end
C_Timer = { After = function(_, f) timers[#timers + 1] = f end, NewTicker = function(_, f) tickers[#tickers + 1] = f end }
chat = {}; DEFAULT_CHAT_FRAME = { AddMessage = function(_, m) chat[#chat + 1] = plain(m) end }
SlashCmdList, UISpecialFrames = {}, {}
Enum = { UITextureSliceMode = { Stretched = 0 }, TooltipDataType = { Item = 0 }, BagIndex = { Backpack = 0, Bag_1 = 1, CharacterBankTab_1 = 6, AccountBankTab_1 = 15, Characterbanktab = -2 } }
GameTooltip = { lines = {}, AddLine = function(s, a) s.lines[#s.lines + 1] = plain(a) end, AddDoubleLine = function(s, a, b) s.lines[#s.lines + 1] = plain(a) .. " = " .. plain(b) end, SetOwner = function() end, Show = function() end, Hide = function() end }
TooltipDataProcessor = { AddTooltipPostCall = function(_, f) tooltip = f end }
function hooksecurefunc(t, k, f) local o = t[k]; assert(o, k); t[k] = function(...) o(...); f(...) end end
me = { "Brewina", "Realm 12", "Alliance", "MAGE", 60 }
UnitFullName = function() return me[1], "Realm12" end GetRealmName = function() return me[2] end UnitFactionGroup = function() return me[3] end UnitClass = function() return "x", me[4] end UnitLevel = function() return me[5] end
GetTime = function() return 1000 end PlaySound = function() end ReloadUI = function() end
RAID_CLASS_COLORS = { MAGE = { r = .25, g = .78, b = .92 }, DRUID = { r = 1, g = .49, b = .04 } }
ITEM_QUALITY_COLORS = { [1] = { r = 1, g = 1, b = 1 }, [2] = { r = .12, g = 1, b = 0 }, [3] = { r = 0, g = .44, b = .87 } }
C_Item = { GetItemNameByID = function() end, GetItemIconByID = function(id) return "item" .. id end, GetItemQualityByID = function(id) return id % 3 + 1 end, DoesItemExist = function() return true end, GetItemID = function(l) return l.id end, GetItemInfo = function(id) return "n", 1, 1, 1, 1, 1, 1, 1, 1, 1, vendor[id] end, GetItemCount = function(id, bank) return tools[id] or 0 end, GetItemCooldown = function(id) local l = toolcd[id]; if l then return 1000 - (255600 - l), 255600, 1 end return 0, 0, 1 end }
tools, toolcd, vendor = {}, {}, {}; C_Spell = { GetSpellInfo = function(id) return { castTime = id == 17635 and 25000 or 0 } end }
bags = {}; C_Container = { GetContainerNumSlots = function(b) return bags[b] and #bags[b] or 0 end, GetContainerItemInfo = function(b, s) local x = bags[b][s]; return x and { itemID = x[1], stackCount = x[2] } end }
mine, market, searches = {}, {}, {}
C_AuctionHouse = { QueryOwnedAuctions = function() fire("OWNED_AUCTIONS_UPDATED") end, GetNumOwnedAuctions = function() return #mine end, GetOwnedAuctionInfo = function(i) return mine[i] end, IsThrottledMessageSystemReady = function() return not throttled end,
  SendSearchQuery = function(k) searches[#searches + 1] = k.itemID; local m = market[k.itemID]; if m and not m.silent then if m.item then fire("ITEM_SEARCH_RESULTS_UPDATED", k) else fire("COMMODITY_SEARCH_RESULTS_UPDATED", k.itemID) end end end,
  GetNumCommoditySearchResults = function(id) local m = market[id]; return m and not m.item and #m or 0 end, GetCommoditySearchResultInfo = function(id, i) return market[id][i] end,
  GetNumItemSearchResults = function(k) return #(market[k.itemID] or {}) end, GetItemSearchResultInfo = function(k, i) return market[k.itemID][i] end,
  PostCommodity = function() end, CalculateCommodityDeposit = function(id, d, n) return 750 * n end, ConfirmCommoditiesPurchase = function() end, PlaceBid = function() end, GetAuctionInfoByID = function() return { itemKey = { itemID = 1 } } end }
inbox = {}; GetInboxNumItems = function() return #inbox end
GetInboxInvoiceInfo = function(i) local m = inbox[i]; return m.kind, m.name, "x", m.bid, 0, 0, m.cut or 0, 0, 0, 0, m.n end
GetInboxItem = function(i) return "n", inbox[i].id, 1, inbox[i].n end GetInboxHeaderInfo = function(i) return 1, 1, "AH", inbox[i].subject or "s", 0, 0, inbox[i].left end
cds = {}; known = {}; open = { professionID = 2, parentProfessionID = 171, professionName = "Alchemy", skillLevel = 300, maxSkillLevel = 300 }
Enum.RecipeRequirementType = { SpellFocus = 0, Totem = 1, Area = 2 }
crafted, opened, unmet = {}, {}, nil; GetCursorPosition = function() return 500, 300 end; function R:GetEffectiveScale() return 1 end
C_TradeSkillUI = { IsTradeSkillReady = function() return open ~= nil end, OpenTradeSkill = function(l) opened[#opened + 1] = l; return true end, OpenRecipe = function(s) recipeShown = s end, CraftRecipe = function(s, n) assert(open, 'window closed'); crafted[#crafted + 1] = { s, n } end, GetRecipeRequirements = function(id) return id == 17635 and { { name = "Alchemy Laboratory", type = 0, met = not unmet }, { name = "A wand", type = 1, met = true } } or {} end, GetBaseProfessionInfo = function() return open end, GetAllRecipeIDs = function() local o = {}; for k in pairs(known) do o[#o + 1] = k end; o[#o + 1] = 999; return o end, GetRecipeInfo = function(id) return { learned = known[id] or false } end, GetRecipeCooldown = function(id) return cds[id] end, IsNPCCrafting = function() return false end }
function load_addon(dir) local ns = {}; for l in io.lines(dir .. "/AuctionTiming.toc") do if l:find("%.lua") then assert(loadfile(dir .. "/" .. l:gsub("%s", "")))("AuctionTiming", ns) end end; return ns end
-- dump what is visible
local function esc(s) return (s:gsub('[%c"\\]', function(c) return ("\\u%04x"):format(c:byte()) end)) end
local ORDER = { BACKGROUND = 1, BORDER = 2, ARTWORK = 3, OVERLAY = 4 }
function every() return all end
function dumpframe(file, root) local w = AuctionTimingWindow; AuctionTimingWindow = root; dump(file); AuctionTimingWindow = w end
incombat = false; InCombatLockdown = function() return incombat end
function dump(file) local out = {}
  local function walk(f, a, clip) if not f.shown then return end; a = a * f.alpha
    if f.kind == "ScrollFrame" then local x, y, w, h = f:Rect(); clip = ("[%g,%g,%g,%g]"):format(x, y, w, h) end
    local regs, subs = {}, {}
    for i, k in ipairs(f.kids) do k.i = i; if k.kind == "Texture" or k.kind == "FontString" then regs[#regs + 1] = k else subs[#subs + 1] = k end end
    table.sort(regs, function(p, q) local x, y = ORDER[p.layer] or 3, ORDER[q.layer] or 3; if x ~= y then return x < y end if p.kind ~= q.kind then return p.kind == "Texture" end return p.i < q.i end)
    for _, r in ipairs(regs) do if r.shown then local x, y, w, h = r:Rect(); local c = r.solid or r.colour or { 1, 1, 1 }
      out[#out + 1] = ('{"k":"%s","x":%g,"y":%g,"w":%g,"h":%g,"a":%g,"c":[%g,%g,%g],"clip":%s,"file":"%s","solid":%s,"text":"%s","font":"%s","size":%g,"align":"%s","wrap":%s}'):format(r.kind, x, y, w, h, a * r.alpha * (c[4] or 1), c[1], c[2], c[3], clip or "null", esc(tostring(r.file or "")), r.solid and "true" or "false", esc(r.text or ""), esc(r.font or ""), r.size or 0, r.align or "LEFT", r.wrap and "true" or "false") end end
    if f.kind == "EditBox" and f.qty then local x, y, w, h = f:Rect(); out[#out + 1] = ('{"k":"FontString","x":%g,"y":%g,"w":%g,"h":%g,"a":%g,"c":[%g,%g,%g],"clip":%s,"file":"","solid":false,"text":"%s","font":"%s","size":%g,"align":"CENTER","wrap":false}'):format(x, y + 5, w, h - 5, a, f.colour[1], f.colour[2], f.colour[3], clip or "null", f:GetText(), esc(f.font), f.size) end
    for _, k in ipairs(subs) do walk(k, a, clip) end end
  walk(AuctionTimingWindow, 1); local h = io.open(file, "w"); h:write("[" .. table.concat(out, ",\n") .. "]"); h:close() end
