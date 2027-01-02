# Auction Timing

Windows app and World of Warcraft: Forever addon that say when to buy, craft and sell.

- `src/` the page shown in the app. `npm run page` builds it. `src/news.js` is the patch-note list. `src/costs.js` holds what recipes cost from vendors, trainers and for Merchant’s Favor, and where the rest drop; `tools/costs.js` rebuilds it after a patch. Favor prices read by the addon from an open vendor window go before the built-in ones. `src/tables.js` lists which recipes need a placed crafting table, and works out what to make first. `src/own.js` covers listing deposits, your own sales and what to do with items you own; `tools/vendor.js` rebuilds the vendor prices behind the deposits (`src/vendor.js`). `src/faire.js` is the Darkmoon page: the decks and their cards, the Faire dates and what past Faires did to prices. `src/check.js` is the plan check-up: what saved plans make at today’s prices, warnings and swaps.
- `addon/AuctionTiming/` the in-game addon. Raise `## Version` in the .toc when it changes.
- `main.js`, `wow.js`, `lua.js`, `preload.js` the desktop app.
- `npm run dist` builds the installer on Windows. `npm run update-file` makes the small update file.
- `test/` the addon against a mock game (`lua5.1 test.lua`) and the app against a made-up game folder (`npm run test:app`, and `test/smoke.js`, which needs no live prices).

Every push builds the installer, installs it on Windows and tests it. On the default branch it then publishes the version in `package.json` to the public `auction-timing-downloads` repository, so raise that version for a new release. This needs the repository secret `DOWNLOADS_TOKEN`, a fine-grained token with read and write access to the contents of that repository only.

Installed copies look there when someone presses “Check for updates”. The address is `build.publish` in `package.json`; copies already installed keep the address they were built with, so don’t rename or remove that repository. `test/update.js` tests the button.

Prices: [Data by Umbral Market](https://umbralmarket.com/forever).
