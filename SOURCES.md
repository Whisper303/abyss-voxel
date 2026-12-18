# 源码来源与改造说明

下载日期：2026-09-15。

## 1. 官方体素网格示例

- 仓库：https://github.com/mrdoob/three.js
- 固定版本：r160
- 提交：`d04539a76736ff500cae883d6a38b3dd8643c548`
- 原文件：https://github.com/mrdoob/three.js/blob/r160/manual/examples/voxel-geometry-culled-faces.html
- 原始下载：https://raw.githubusercontent.com/mrdoob/three.js/r160/manual/examples/voxel-geometry-culled-faces.html
- 本地原件：`upstream/voxel-geometry-culled-faces.html`（未改动，作为来源存档，其原始相对路径不是本项目的运行入口）。
- 实际提取：`class VoxelWorld` 以及 `VoxelWorld.faces` 完整定义，保存为 `js/voxel-world.js`。除来源注释外保持原样。
- 实际调用：`js/map.js` 的 `ExpeditionWorld` 继承未修改的 VoxelWorld，覆盖世界坐标采样；`js/scene.js` 按 16 格分区调用 `generateGeometryDataForCell`，使用返回的坐标、法线和索引绘制扩大后的海床。跨区采样剔除内部接缝面。
- 未接入：原示例的透视摄像头、OrbitControls 与正弦地形生成部分。

该示例文件标注 BSD 许可。手册源自 Three.js Fundamentals，其仓库 README 说明内容已迁入官方 three.js/manual：

- https://github.com/gfxfundamentals/threejsfundamentals
- 许可证：https://github.com/gfxfundamentals/threejsfundamentals/blob/master/LICENSE
- 下载的许可保存在 `upstream/LICENSE-voxel.txt`，版权声明为 Copyright 2018, Google Inc.。

## 2. Three.js 渲染库

- 下载：https://raw.githubusercontent.com/mrdoob/three.js/r160/build/three.min.js
- 本地：`vendor/three.min.js`
- MIT 许可证：https://github.com/mrdoob/three.js/blob/r160/LICENSE
- 本地许可：`vendor/THREE-LICENSE.txt`
- 选择固定 r160 经典脚本构建，是为了支持无需服务器、无需联网直接打开本地 HTML。控制台可能显示上游关于经典脚本构建已弃用的提示，不影响这个固定离线版本运行。

## 3. 本次新增内容

固定海床布局、物件配色、岩礁、海草、珊瑚、石门遗迹、鱼群模型、装饰光雾、45° 正交摄像头、HTML/CSS 界面、可新建及拖动的代码窗口、近景像素双手和海叉、设置入口与本地预览服务均为本项目新增。2026-09-17 增加 192 × 192 的连通峡谷、方块潜水员、游动与碰撞、跟随镜头及路线小地图。没有打怪、生存数值消耗、存档或代码执行。

官方示例本身仅提供绿色地形和浅蓝背景，并没有水下物件素材。本项目的海床与物件配色为新增内容，不将其标注为上游模组自带配色。

下载文件的 SHA-256 记录见 `upstream/checksums.json`。

## 4. NICECHUNK 方块材质

- 用户选定仓库：https://github.com/nicechunk/game
- 下载的 game 提交：`975fc36bfb4ef29f840423d412201629b72c9bd2`。
- 此提交绑定的引擎：https://github.com/nicechunk/chunk.js/tree/cf2700240a741aa74eceb866722c6238a902afde
- 实际复用：`renderer/texture-array-manager.js` 的 `TextureArrayManager.generateMaterialTile`，配合 `world/material-registry.js` 与 `world/block-registry.js`，生成 stone、deepStone、sand、gravel、sandstoneBlock 五种纹理。
- 生成参数来自 game 的 `play/main.js`：种子 `nicechunk-mainnet-001`，尺寸 32 × 32。
- 原游戏材质由代码生成，没有单独的贴图安装包。已将实际生成的原色 PNG、未修改的源码依赖与许可证整理为 `vendor/nicechunk-blocks/`。
- 改动：提前把纹理转成中性亮度数据，均值维持原页面纹理的亮度，再由原有材质颜色着色。因此保留用户认可的水下配色，新增纹理细节，不加入“示例原色”切换。
- 运行时读取本地 `tiles.js` 并创建 Three.js 纹理；不启动原游戏，不运行其账号、联网或区块链功能。
- 许可依据：game 的 LICENSE 为 Apache-2.0；固定引擎提交自身的 LICENSE 为 MIT，以随包保存的实际文件为准。
- 完整来源、文件校验及修改记录：`vendor/nicechunk-blocks/manifest.json`。
