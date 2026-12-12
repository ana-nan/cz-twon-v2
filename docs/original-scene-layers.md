# 原图实体分割 v2

## 交付

`public/assets/original-scene/v2/` 中的 `day/`、`night/` 保存原图实体的独立透明 PNG；`manifest.json` 保存每项的原图坐标、包围盒和遮挡层级。它们是原画像素的蒙版裁切，不是重新绘制的建筑或树木。

日景源是原 `plaza-circle-day.png` 加原有 `composeDaylight` 许愿池岸沿组合，夜景源为 `plaza-island-pool-night.jpg`。两套均为 1671 × 941，每套单独修轮廓；亭子的柱间、桌椅和椅腿之间、树杈间隙采用透明镂空。前后排的植被、木栏杆和石柱分别分割，补齐中景灯柱脚花丛、沿岸灌木、远岸树丛、山脊和云层。创智小龙、板报、角色、节日装饰原本已有透明素材，继续沿用。

## 底景与原图保持

`clean-plate-day.png`、`clean-plate-night.png` 用内置 imagegen 以两张原图编辑补底。提示词仅要求移除亭子、树木、远处建筑、长椅、圆凳、前景花丛和栏杆，延续其后面的草地、水面、铺地或远山，保持原画构图、透视、光照和大地形。生成结果仅用于实体蒙版内部，不整张替换场景。

新增远景分层后，`clean-plate-complete-day.png`、`clean-plate-complete-night.png` 在原补底基础上移除云、山脊、远岸树林和夜景月亮。当前导出器使用这两张完整补底，采样仍限于实体蒙版内部；未被裁切覆盖的可见区域保持原画。生成输入、输出与完整提示词记录于 `sky-backing-generation.json`。

最终 `background-day.png`、`background-night.png` 是原图与补底图的局部合成：所有实体以外的可见区域保留原图；实体内侧换成补底；轮廓边缘留 1 像素采样保护，避免缩放时的透明色边。图层原位叠回后与原始组合图逐像素比较，报告保存在 `validation.json`。

本次分割保留原图中实际可见的部分，不臆造被其他物体挡住的结构。背景补齐主要为细微层间运动准备，不意味着任意大幅移动后能还原原画未出现过的空间。

## 渲染

- 所有坐标统一映射 `sx=1600/1671`、`sy=900/941`；不独立挪动、拉伸物体。
- 日夜所有图层和底景 decode 完成后一起切换，下载过程中保留完整原画。
- 背景 WebGL 使用局部补底图，水面材质及点击判定仍来自原始组合图。
- 白天的原有调色在运行时统一应用，PNG 不预烘滤镜。
- `paperCutoutStyle.ts` 根据原图的透明轮廓生成受光边、背光线与轻投影。远景、中景、植被和前景分别控制描线宽度与明暗。移动角色与换装头像沿用原有的细纸边。
- `scenePencil.ts` 把云山、树叶、木纹、灯柱等细节画在各自的透明画布上。画布与对应实体共享位置、尺寸和层级，原 PNG 的透明度遮罩将笔触限制在物体内部。
- 水面和广场的笔触在底景上方、所有实体下方。`plazaJoints.ts` 按日夜两幅原画分别勾出弧形台阶、扇形砖缝和入口铺石。`plazaPencil.ts` 补上高光和短排线。笔触在画布挂载和日夜切换时绘制，随场景一起缩放。
- 日夜切换时背景与实体同帧切换，避免底景渐变、实体瞬间换色造成的短暂拼贴。
- 分层场景关闭仅作用于底图的移动云影压暗，避免独立实体和底景光照不一致；保留湖面与天空动效。
- 五个圆凳保持在围坐小龙之后；板报在后方花丛之前。

每次导出将各模式的图层数量、替换像素数和原位重组误差写入 `validation.json`；该文件与 manifest 一起提交。月亮只在夜景导出。导出器对任何超过允许误差的重组直接报错，不输出错位图层。

## 复查与导出

启动 Vite 后打开 [图层检查页](./original-scene-layer-review.html)。“轮廓与投影”和“手绘笔触”可单独开关，默认均开启，切换日夜会保留这两项设置。关闭两项可检查原始抠图，按住“对比原图”可核对位置和比例。

隐藏物体会一起隐藏对应的笔触。开启“透明底检查”会隐藏底景、水面和广场笔触，便于检查镂空与遮挡。所有视觉效果都在运行时叠加，原始 PNG 保持不变。

轮廓源码分别位于 `originalArchitectureContours.ts`、`originalPropContours.ts`、`originalFoliageContours.ts`、`originalInfrastructureContours.ts`、`originalRemainingFoliageContours.ts`、`originalRearInfrastructureContours.ts` 和 `originalSkyContours.ts`。远景遮挡通过 `excludePaths` / `nightExcludePaths` 逐项从蒙版中扣除，避免遮挡轮廓相交时出现镂空反转；日夜独有实体通过 `dayHidden` / `nightHidden` 控制，不会生成空白占位图层。

修改轮廓后运行：

```sh
python3 scripts/export-original-scene.py
```

Python 仅启动 Playwright 浏览器并把返回文件写入工作区。所有图像裁切由浏览器原生 Canvas / Path2D 完成；不对原像素做重绘、生成或色键替换。导出器同时写出日夜透明底总览、原图、重组图与数值校验；校验不通过会停止导出。
