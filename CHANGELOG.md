# Changelog

## [1.1.0](https://github.com/Seeroy/MosaicOne/compare/v1.0.1...v1.1.0) (2026-12-29)


### Features

* **artifacts:** let the assistant find files by day or tag, rename and delete them ([12177ab](https://github.com/Seeroy/MosaicOne/commit/12177abc936bc6eff852ecdc445d9265def5ac7d))
* **projects:** collect files and records, link events and files, manage from chat ([60932fa](https://github.com/Seeroy/MosaicOne/commit/60932fa5f6af20c344822a5da508beda5796e456))
* **web:** give projects their own section in the navigation ([9c08187](https://github.com/Seeroy/MosaicOne/commit/9c081876bd3e175a3162035d703e07a3232d40c4))


### Fixes

* **agent:** keep run events while the buffer is replayed, update bun and dependencies ([79244ef](https://github.com/Seeroy/MosaicOne/commit/79244efcfabb3f3bbc6608b6217add03302d3419))
* events race cond ([25b7f1a](https://github.com/Seeroy/MosaicOne/commit/25b7f1ade012c672ea58cbd3d47ad8285ea3ebcf))
* **telegram:** name the pressed button under a notification instead of a bare done ([d2055cf](https://github.com/Seeroy/MosaicOne/commit/d2055cfa028380fb512ff3331acf8da9a3239bfa))
* **telegram:** show job and task results as formatted text instead of raw markdown ([55a2c35](https://github.com/Seeroy/MosaicOne/commit/55a2c3577df30955e2039f9626960dea6537419d))

## [1.0.1](https://github.com/Seeroy/MosaicOne/compare/v1.0.0...v1.0.1) (2026-12-25)


### Features

* **miniapp:** choose the section the mini app opens at (Settings, Appearance, bottom bar) ([72f2d19](https://github.com/Seeroy/MosaicOne/commit/72f2d193c1d9156c53bff50c1c28d3a372f68041))


### Fixes

* account deletion phrase wrong ([f1e8943](https://github.com/Seeroy/MosaicOne/commit/f1e894359ad90b235c521f6a852f973d7812a53c))
* **agent:** drop plans and unanswered assistant cards left for more than 24 hours ([72f2d19](https://github.com/Seeroy/MosaicOne/commit/72f2d193c1d9156c53bff50c1c28d3a372f68041))
* **chat:** add a button to dismiss a plan that was not finished ([72f2d19](https://github.com/Seeroy/MosaicOne/commit/72f2d193c1d9156c53bff50c1c28d3a372f68041))
* **deps:** update dependencies to their latest patch and minor releases ([27416e6](https://github.com/Seeroy/MosaicOne/commit/27416e6e373b3ac34d83c7e0570df8070c6c1f4a))
* **miniapp:** highlight More instead of Chat on the More screen ([72f2d19](https://github.com/Seeroy/MosaicOne/commit/72f2d193c1d9156c53bff50c1c28d3a372f68041))
* **tasks:** answer correctly when access to a shared list is revoked during a change ([da09054](https://github.com/Seeroy/MosaicOne/commit/da09054345d0485556dfc187a565cf3f1b019da8))
* **web:** show a loading screen at once when moving between sections, so a second tap no longer hits the old screen ([72f2d19](https://github.com/Seeroy/MosaicOne/commit/72f2d193c1d9156c53bff50c1c28d3a372f68041))


### Security

* **deps:** update the html parser to close two denial of service advisories ([27416e6](https://github.com/Seeroy/MosaicOne/commit/27416e6e373b3ac34d83c7e0570df8070c6c1f4a))

## 1.0.0 (2026-12-20)


### Fixes

* **ci:** depends racing lol ([5218304](https://github.com/Seeroy/MosaicOne/commit/521830453bd69f066cc1b62817ffa7933bed15ba))
* **ci:** oxlint vs release-please ([2bf6fe5](https://github.com/Seeroy/MosaicOne/commit/2bf6fe50dd636a502a8c427600298e5aa69b944a))
* coverage test ([fa6345b](https://github.com/Seeroy/MosaicOne/commit/fa6345bc501547d42e53f911b744798db664a329))
* modules index url ([e87aab0](https://github.com/Seeroy/MosaicOne/commit/e87aab0f9da931734cc9cee7cfde0b39d7c05178))
* **test:** test timeout too small ([837f1cd](https://github.com/Seeroy/MosaicOne/commit/837f1cd57beb173e80891b4fcb62564609ff25d2))
* **test:** tg bot racing tests ([fce6d67](https://github.com/Seeroy/MosaicOne/commit/fce6d67d262663b889a098a479b09f09e2f6cbe8))
