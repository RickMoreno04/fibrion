import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { SECONDS } from '@/lib/config'
export default function Console({
  index,
  text,
  deadline,
  disabled,
  submit,
  reduced,
}: {
  reduced: boolean
  index: number
  text: string
  deadline: number
  disabled: boolean
  submit: (s: string) => void
}) {
  const [left, set] = useState(SECONDS)
  const bar = useRef<HTMLDivElement>(null),
    field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (disabled) return
    const expires = setTimeout(() => submit(''), Math.max(0, deadline - Date.now()))
    let animation = 0
    function tick() {
      const t = Math.max(0, deadline - Date.now())
      set(Math.ceil(t / 1000))
      if (bar.current) bar.current.style.transform = 'scaleX(' + Math.min(1, t / (SECONDS * 1000)) + ')'
      if (t > 0) animation = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      clearTimeout(expires)
      cancelAnimationFrame(animation)
    }
  }, [deadline, disabled, submit])
  return (
    <>
      <div className="question-box">
        <span id="prompt-step">Prompt {index + 1} of 5</span>
        <h2 id="prompt">{text}</h2>
      </div>
      <div className="console-wrap">
        <motion.section
          className="console panel"
          initial={reduced ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16, transition: { duration: reduced ? 0 : 0.25 } }}
          transition={{ duration: 0.45, ease: [0.15, 0.85, 0.2, 1] }}
          onAnimationComplete={() => field.current?.focus({ preventScroll: true })}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!disabled) submit(Date.now() > deadline ? '' : (field.current?.value ?? ''))
            }}
          >
            <span
              role="timer"
              aria-label={left + ' seconds left'}
              className={'round-time' + (left <= 4 ? ' urgent' : '')}
              style={{ background: 'conic-gradient(currentColor ' + left * 24 + 'deg, #373737 0deg)' }}
            >
              <b>{left}</b>
            </span>
            <div className="field">
              <input
                ref={field}
                autoFocus
                autoCorrect="off"
                spellCheck={false}
                autoComplete="off"
                disabled={disabled}
                maxLength={105}
                aria-labelledby="prompt-step prompt"
                placeholder="Type an AWS service"
                enterKeyHint="send"
              />
              <div ref={bar} className={'timebar' + (left <= 4 ? ' urgent' : '')} />
            </div>
            <button disabled={disabled} className="send">
              Ping <kbd>Enter</kbd>
            </button>
          </form>
        </motion.section>
      </div>
    </>
  )
}
