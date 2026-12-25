import { withChatResources } from "@alwith/module-chat/locales"
import i18next from "i18next"
import { initReactI18next } from "react-i18next"

import app from "../alwith.app.json"

const resources = withChatResources({
  en: { translation: { kitty: {"title":"Kitty theme","classic":"Classic","green":"Santa","pink":"Holly","red":"Reindeer","auto":"Holidays","scope":"Changes the running app icon, workspace colors and split-view hint.","schedule":"Now using {{name}}. Switches automatically for Valentine’s Day, Christmas and New Year.","failed":"Could not apply the theme.","release":"Release to move"},
    platformAuth: { intro: "Sign in to your ALwith account", independent: "This app signs in on its own. Your ALwith account and entitlements stay the same; model provider sign-in is separate.", codeLogin: "Email code", passwordLogin: "Password", register: "Register", email: "Email", code: "Verification code", password: "Password", sendCode: "Send code", resend: "Resend in {{seconds}}s", signIn: "Sign in", failed: "Authentication failed. Please try again.", invalidEmail: "Enter a valid email address.", registered: "This email is already registered. Please sign in.", passwordRule: "8–26 characters, including a letter and a number; no spaces.", waitlisted: "Your account is on the waitlist.", disabled: "Your account is disabled." }, panels: "Workspace panels", resizePanels: "Resize split", moveNext: "Move to next screen", leftSide: "Left", rightSide: "Right", swapIntoFirst: "Move {{panel}} to the first screen", swapWith: "Swap with {{panel}}", workspace: "Workspace", openWorkspace: "Open workspace", closeWorkspace: "Close workspace", hideTree: "Hide file tree", showTree: "Show file tree", openTree: "Open file tree", moreActions: "More actions", newTab: "New tab", simulator: "Simulator", maximizePanel: "Maximize panel", restorePanel: "Restore panel", closePanel: "Close panel", loadingPanel: "Loading…", selectFolder: "Choose a project folder", openFolder: "Open folder", ready: "Ready", connecting: "Connecting…", copy: "Copy", signOut: "Sign out", chat: "Chat", newChat: "New chat", settings: "Settings", userGuide: "User guide", leadingNavigation: "Leading navigation", pinSidebar: "Pin sidebar", collapseSidebar: "Collapse sidebar", licensesTitle: "Licenses", licenses: "Bundles the OpenAI Codex CLI (Apache-2.0) and codex-acp-v2 (Apache-2.0). Not affiliated with OpenAI.", untitled: "New conversation", leadingTitle: "Your workspace", leadingBody: "This screen is yours: describe the pages and business you want and your coding agent builds them here." } },
  "zh-CN": { translation: { kitty: {"title":"Kitty 主题","classic":"经典","green":"圣诞帽","pink":"冬青","red":"小鹿","auto":"跟随节日","scope":"同步更换运行中的应用图标、工作区配色和推屏提示。","schedule":"当前为「{{name}}」，情人节、圣诞季和元旦自动切换。","failed":"主题切换失败，请检查应用是否正常运行。","release":"松开移至下一屏"},
    platformAuth: { intro: "登录你的 ALwith 账号", independent: "本应用单独登录，同一 ALwith 账号的权益不变。模型供应商登录单独设置。", codeLogin: "验证码登录", passwordLogin: "密码登录", register: "注册", email: "邮箱", code: "验证码", password: "密码", sendCode: "发送验证码", resend: "{{seconds}} 秒后重发", signIn: "登录", failed: "认证失败，请重试。", invalidEmail: "请输入有效邮箱。", registered: "该邮箱已注册，请直接登录。", passwordRule: "8–26 位，包含字母和数字，不含空格。", waitlisted: "你的账号正在等待开通。", disabled: "你的账号已停用。" }, panels: "工作区面板", resizePanels: "调整分屏宽度", moveNext: "移至下一屏", leftSide: "左侧", rightSide: "右侧", swapIntoFirst: "将{{panel}}移回一屏", swapWith: "与{{panel}}交换", workspace: "工作区", openWorkspace: "打开工作区", closeWorkspace: "关闭工作区", hideTree: "隐藏文件树", showTree: "显示文件树", openTree: "打开文件树", moreActions: "更多操作", newTab: "新标签页", simulator: "模拟器", maximizePanel: "放大至二屏", restorePanel: "缩小至一屏", closePanel: "关闭面板", loadingPanel: "加载中…", selectFolder: "请选择项目文件夹", openFolder: "打开文件夹", ready: "就绪", connecting: "连接中…", copy: "复制", signOut: "退出登录", chat: "对话", newChat: "新对话", settings: "设置", userGuide: "用户指南", leadingNavigation: "左侧导航", pinSidebar: "固定侧边栏", collapseSidebar: "收起侧边栏", licensesTitle: "许可", licenses: "内置 OpenAI Codex CLI（Apache-2.0）与 codex-acp-v2（Apache-2.0）。与 OpenAI 无关联。", untitled: "新对话", leadingTitle: "你的工作空间", leadingBody: "这一屏是你的：描述你想要的页面和业务，编程 Agent 会把它们做到这里。" } }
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
