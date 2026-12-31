import browserEn from "./features/browser/en.json"
import browserZh from "./features/browser/zh-CN.json"
import { withChatResources } from "@alwith/module-chat/locales"
import i18next from "i18next"
import { initReactI18next } from "react-i18next"

import app from "../alwith.app.json"

const resources = withChatResources({
  en: { translation: { ...browserEn, kitty: {"title":"Kitty theme","classic":"Classic","green":"Santa","pink":"Holly","red":"Reindeer","auto":"Holidays","scope":"Changes the running app icon, workspace colors and split-view hint.","schedule":"Now using {{name}}. Switches automatically for Valentine’s Day, Christmas and New Year.","failed":"Could not apply the theme.","release":"Release to move"},
    appearance: {
      style: "Visual style", basic: "Basic", advanced: "Advanced", accent: "Accent color",
      hint: "Highlights buttons and selected controls.", custom: "Custom color",
      colors: { default: "Default", blue: "Blue", green: "Green", yellow: "Yellow", pink: "Pink", orange: "Orange", purple: "Purple", black: "Black", custom: "Custom" }
    },
    overviewMove: {
      arrange: "<strong>Drag or select</strong> to adjust the layout",
      open: "<strong>Double-click</strong> to open a panel",
      moving: "Moving <moving>{{panel}}</moving>", choose: "Choose a position for <moving>{{panel}}</moving>",
      wholeScreen: "Move <moving>{{panel}}</moving> to screen {{n}}",
      left: "Move <moving>{{panel}}</moving> to the left of screen {{n}}",
      right: "Move <moving>{{panel}}</moving> to the right of screen {{n}}", splitLeft: "Split left", splitRight: "Split right",
      whole: "Swap screens",
      guide: "Move onto screen 1 to swap or split", options: "Screen 1 layout", exchange: "Move over another panel to swap",
      placeTarget: "<strong>Click a destination</strong> to place the panel",
      drag: "<strong>Drag</strong> to choose a destination",
      fixed: "This screen is fixed and can’t accept panels",
      release: "<strong>Release</strong> to place the panel",
      cancel: "<strong>Esc</strong> to cancel",
      screen: "Screen {{n}}"
    },
    searchActivity: "Search activity titles",
    quota: {
      days: "{{days}}d {{hours}}h", hours: "{{hours}}h", minutes: "{{minutes}}m",
      resetTime: "Resets {{reset}}",
      details: "Codex weekly quota left {{remaining}} · Resets {{reset}}"
    },
    panelSettings: {
      "title": "Panels",
      "restore": "Reopen panels on startup",
      "restoreHint": "Reopen the tools you left open. Turn off to start with chat only.",
      "toolbar": "More actions",
      "toolbarHint": "Choose which tools appear in the top-right menu. Hiding a tool keeps its panel open.",
      "files": "File tree",
      "failed": "Could not save panel settings."
    },
    platformAuth: { intro: "Sign in to your ALwith account", independent: "This app signs in on its own. Your ALwith account and entitlements stay the same; model provider sign-in is separate.", codeLogin: "Email code", passwordLogin: "Password", register: "Register", email: "Email", code: "Verification code", password: "Password", sendCode: "Send code", resend: "Resend in {{seconds}}s", signIn: "Sign in", failed: "Authentication failed. Please try again.", invalidEmail: "Enter a valid email address.", registered: "This email is already registered. Please sign in.", passwordRule: "8–26 characters, including a letter and a number; no spaces.", waitlisted: "Your account is on the waitlist.", disabled: "Your account is disabled." }, panels: "Workspace panels", resizePanels: "Resize split", moveNext: "Move to next screen", leftSide: "Left", rightSide: "Right", chooseSwapTarget: "Choose a panel to swap with", swapWith: "{{side}} · Swap with {{panel}}", workspace: "Workspace", openWorkspace: "Open workspace", closeWorkspace: "Close workspace", hideTree: "Hide file tree", showTree: "Show file tree", openTree: "Open file tree", moreActions: "More actions", newTab: "New tab", simulator: "Simulator", maximizePanel: "Move to a separate screen", restorePanel: "Move back to the first screen", closePanel: "Close panel", loadingPanel: "Loading…", selectFolder: "Choose a project folder", openFolder: "Open folder", ready: "Ready", connecting: "Connecting…", copy: "Copy", signOut: "Sign out", chat: "Chat", newChat: "New chat", settings: "Settings", userGuide: "User guide", leadingNavigation: "Leading navigation", pinSidebar: "Pin sidebar", collapseSidebar: "Collapse sidebar", licensesTitle: "Licenses", licenses: "Bundles the OpenAI Codex CLI (Apache-2.0) and codex-acp-v2 (Apache-2.0). Not affiliated with OpenAI.", untitled: "New conversation", leadingTitle: "Your workspace", leadingBody: "This screen is yours: describe the pages and business you want and your coding agent builds them here." } },
  "zh-CN": { translation: { ...browserZh, kitty: {"title":"Kitty 主题","classic":"经典","green":"圣诞帽","pink":"冬青","red":"小鹿","auto":"跟随节日","scope":"同步更换运行中的应用图标、工作区配色和推屏提示。","schedule":"当前为「{{name}}」，情人节、圣诞季和元旦自动切换。","failed":"主题切换失败，请检查应用是否正常运行。","release":"松开移至下一屏"},
    appearance: {
      style: "视觉风格", basic: "基础", advanced: "高级", accent: "强调色",
      hint: "用于高亮按钮和选中的控件。", custom: "自定义颜色",
      colors: { default: "默认", blue: "蓝色", green: "绿色", yellow: "黄色", pink: "粉色", orange: "橙色", purple: "紫色", black: "黑色", custom: "自定义" }
    },
    overviewMove: {
      arrange: "<strong>拖动或点选</strong> 调整布局",
      open: "<strong>双击</strong> 打开面板",
      moving: "正在移动<moving>「{{panel}}」</moving>", choose: "为<moving>「{{panel}}」</moving>选择位置",
      wholeScreen: "<moving>「{{panel}}」</moving>移至第{{n}}屏",
      left: "<moving>「{{panel}}」</moving>移至第{{n}}屏左侧", right: "<moving>「{{panel}}」</moving>移至第{{n}}屏右侧",
      splitLeft: "左分屏", splitRight: "右分屏", whole: "全屏换位",
      guide: "移入第一屏，选择全屏换位或分屏", options: "第一屏布局", exchange: "移到另一个面板上换位",
      placeTarget: "<strong>点击目标</strong> 放置面板",
      drag: "<strong>继续拖动</strong> 选择位置",
      fixed: "此屏固定，无法放置面板",
      release: "<strong>松开鼠标</strong> 放置面板",
      cancel: "<strong>Esc</strong> 取消",
      screen: "第 {{n}} 屏"
    },
    searchActivity: "搜索活动标题",
    quota: {
      days: "{{days}}天{{hours}}小时", hours: "{{hours}}小时", minutes: "{{minutes}}分钟",
      resetTime: "下次重置 {{reset}}",
      details: "Codex 周额度剩余 {{remaining}} · 下次重置 {{reset}}"
    },
    panelSettings: {
      "title": "面板",
      "restore": "启动时恢复上次打开的面板",
      "restoreHint": "关闭后，下次启动只打开对话面板。",
      "toolbar": "更多操作",
      "toolbarHint": "选择右上角「…」菜单中的工具。隐藏入口不会关闭已打开的面板。",
      "files": "文件树",
      "failed": "面板设置保存失败。"
    },
    platformAuth: { intro: "登录你的 ALwith 账号", independent: "本应用单独登录，同一 ALwith 账号的权益不变。模型供应商登录单独设置。", codeLogin: "验证码登录", passwordLogin: "密码登录", register: "注册", email: "邮箱", code: "验证码", password: "密码", sendCode: "发送验证码", resend: "{{seconds}} 秒后重发", signIn: "登录", failed: "认证失败，请重试。", invalidEmail: "请输入有效邮箱。", registered: "该邮箱已注册，请直接登录。", passwordRule: "8–26 位，包含字母和数字，不含空格。", waitlisted: "你的账号正在等待开通。", disabled: "你的账号已停用。" }, panels: "工作区面板", resizePanels: "调整分屏宽度", moveNext: "移至下一屏", leftSide: "左侧", rightSide: "右侧", chooseSwapTarget: "选择交换对象", swapWith: "与{{side}}的{{panel}}交换", workspace: "工作区", openWorkspace: "打开工作区", closeWorkspace: "关闭工作区", hideTree: "隐藏文件树", showTree: "显示文件树", openTree: "文件树", moreActions: "更多操作", newTab: "新标签页", simulator: "模拟器", maximizePanel: "独占一屏", restorePanel: "移回第一屏", closePanel: "关闭面板", loadingPanel: "加载中…", selectFolder: "请选择项目文件夹", openFolder: "打开文件夹", ready: "就绪", connecting: "连接中…", copy: "复制", signOut: "退出登录", chat: "对话", newChat: "新对话", settings: "设置", userGuide: "用户指南", leadingNavigation: "左侧导航", pinSidebar: "固定侧边栏", collapseSidebar: "收起侧边栏", licensesTitle: "许可", licenses: "内置 OpenAI Codex CLI（Apache-2.0）与 codex-acp-v2（Apache-2.0）。与 OpenAI 无关联。", untitled: "新对话", leadingTitle: "你的工作空间", leadingBody: "这一屏是你的：描述你想要的页面和业务，编程 Agent 会把它们做到这里。" } }
} as never)

const LANGUAGE_LABELS: Record<string, string> = { en: "English", "zh-CN": "简体中文" }
/** The languages this app ships (`alwith.app.json`), for the account menu. */
export const LANGUAGES = app.languages.map((code) => ({ code, label: LANGUAGE_LABELS[code] ?? code }))
const LANGUAGE_KEY = `${app.identifier}.language`

function storedLanguage(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_KEY)
  } catch {
    return null
  }
}

/** Switches the UI language and remembers it for the next launch. */
export async function changeLanguage(code: string): Promise<void> {
  await i18next.changeLanguage(code)
  localStorage.setItem(LANGUAGE_KEY, code)
}

void i18next.use(initReactI18next).init({
  resources: resources as never,
  lng: storedLanguage() ?? (navigator.language.startsWith("zh") ? "zh-CN" : "en"),
  fallbackLng: "en",
  interpolation: { escapeValue: false }
})

export default i18next
