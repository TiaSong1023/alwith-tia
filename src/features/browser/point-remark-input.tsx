import { Button } from "@nyssance/shadcn/vega/components/ui/button"
import { Input } from "@nyssance/shadcn/vega/components/ui/input"
import { ArrowUp, Loader2 } from "lucide-react"
import { useState, type CSSProperties } from "react"

export function PointRemarkInput({ style, className, sending, say, send, onSend }: {
  style: CSSProperties; className: string; sending: boolean; say: string; send: string; onSend: (text: string) => void
}) {
  const [text, setText] = useState("")
  const Icon = sending ? Loader2 : ArrowUp
  return <form className={`${className} flex items-center gap-1 rounded-full border bg-popover p-1 shadow-lg`}
    style={style} onSubmit={e => {
      e.preventDefault()
      if (!sending && text.trim()) onSend(text.trim())
    }}>
    <Input autoFocus className="min-w-0 flex-1 border-none bg-transparent shadow-none" value={text}
      placeholder={say} aria-label={say} disabled={sending} onChange={e => setText(e.target.value)} />
    <Button type="submit" size="icon-sm" className="rounded-full" disabled={sending || !text.trim()} aria-label={send}>
      <Icon className={sending ? "animate-spin" : undefined} />
    </Button>
  </form>
}
