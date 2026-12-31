# 分屏右推互动 · 暂停记录

2026-12-25 暂停。已选方案二，参考 [Open-LLM-VTuber 的 Web 前端](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber-Web/blob/main/src/renderer/WebSDK/src/lappmodel.ts)，计划使用 Live2D Cubism Web。角色外观尚未定稿，未接入角色动画。

## 已确定的体验

- 用户希望是 Hello Kitty 全身形象，双手抵住右侧面板。所有主题均不显示箭头进度条。不要改成其他小猫。
- 只有向右推到分屏最小宽度后才进入推屏区。角色探出、伸手、前倾发力。动作与实际拖动距离同步，停住就定格，回拖就收手。成功时可加一个轻微的完成动作，取消时复位。
- 松手推走右侧面板后，视图留在主屏，原左侧面板铺满。主动点击「放大至二屏」仍跟随被放大的面板。
- 沿用「设置 → 外观 → Kitty 主题」和跟随节日的逻辑。图标、页面和将来的角色保持同款风格。经典、圣诞帽、冬青、小鹿四款都保留。

## 视觉反馈

头不要太大。衣服和发饰要协调，日常款用粉色蝴蝶结配粉色衣服，圣诞款统一红色系。之前的红色圣诞全身稿已被否决。最新[日常粉色静态稿](./artwork/kitty-pink.png)仅供评审，未确认，未替换应用图标。

## 工程进度

- `src/layout/panel-layout.ts` 的 `dividerAt` 提供 0 到 1 的拖拽进度。`src/layout/panel-divider.tsx` 在分隔条上发送 `workspace:push-progress`，包括 drag、cancel、commit。
- `src/layout/push-progress.ts` 提供时间线和通用参数适配器。仅用模拟参数对象测试了映射，尚未加载 Live2D Core、真实模型或渲染器。基础主题显示文字提示，Kitty 主题另显示静态主题图标。
- `bun run verify` 通过，含 31 项测试。开发版用 tauri-hasgard 验证过进度 50% → 100% → 25% → 取消，分隔条恢复原位。

## 恢复时

1. 先确认美术方向。要制作 Hello Kitty 角色动画，需用户上传相应角色素材。静态稿不等同于可驱动模型。
2. 核对 [Cubism Web SDK](https://www.live2d.com/en/sdk/download/web/) 的许可和可用模型，按实际模型核对参数。优先验证一套主题的动作与手掌接触位置，再考虑其他主题。
3. 用 tauri-hasgard 验证前推、停住、回拖、取消、推走后留在主屏，以及切换主题和不同窗口宽度。资源不可用时保留现有提示。
