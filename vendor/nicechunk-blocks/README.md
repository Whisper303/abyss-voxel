# NICECHUNK 方块材质提取包

来自用户选定的 [nicechunk/game](https://github.com/nicechunk/game)，实际材质源码位于该版本绑定的 [nicechunk/chunk.js](https://github.com/nicechunk/chunk.js/tree/cf2700240a741aa74eceb866722c6238a902afde)。这是为当前 HTML + CSS + JavaScript 页面整理的本地资源包，不是上游发布的安装器。

## 包含

- `textures/`：石头、深层岩石、沙子、碎石、砂岩五种原色 PNG，每张 32 × 32 像素。
- `tiles.js`：保留上述纹理结构的中性亮度版本，供当前页面用原有沙色、岩石灰色和遗迹颜色着色。没有网页上的配色切换选项。
- `source/`：未修改的纹理生成器、材质注册表、方块注册表及其依赖。
- `manifest.json`：来源仓库、固定提交、种子、处理说明和 SHA-256 校验值。
- `source/LICENSE`：此固定 Chunk.js 提交实际提供的 MIT 许可证。
- `GAME-LICENSE.txt`、`GAME-NOTICE.txt`：game 仓库的 Apache-2.0 许可与声明。

原项目由代码生成方块纹理，没有独立的现成贴图安装包。本包使用上游的生成器、`nicechunk-mainnet-001` 种子和 32 像素尺寸生成 PNG，再预先提取亮度数据。浏览页面时无需运行上游生成器或联网。

## 使用

当前页面已经接入 `tiles.js`。其他 Three.js 项目可以直接加载 `textures/*.png`，并使用最近邻过滤保留像素效果。`source/renderer/texture-array-manager.js` 导出的 `TextureArrayManager` 可重新生成原始材质；调用 `generateMaterialTile` 时不需要 WebGL 实例。

只提取了方块材质，未接入原游戏的账号、区块链、联网、背包、交易或玩法系统。
