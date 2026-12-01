import { useEffect, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'

/** Campo di testo che salva quando esci dal campo (non a ogni tasto). */
export function BlurInput({ value, onCommit, ...rest }: { value: string; onCommit: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  return <input {...rest} value={v} onChange={e => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
}

export function BlurArea({ value, onCommit, ...rest }: { value: string; onCommit: (v: string) => void } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  return <textarea {...rest} value={v} onChange={e => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)} />
}
