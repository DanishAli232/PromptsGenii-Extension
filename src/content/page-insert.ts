type Ref<T> = { current: T }

function isEditable(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false
  if (el instanceof HTMLTextAreaElement) return !el.disabled && !el.readOnly
  if (el instanceof HTMLInputElement) {
    return (
      !el.disabled &&
      !el.readOnly &&
      /^(text|search|url|email|tel|password|number|)$/.test(el.type)
    )
  }
  return el.isContentEditable
}

/**
 * Records the last editable element the user focused *on the page*, so the
 * Insert action has somewhere to write once focus has moved into our panel.
 * Events originating inside the shadow root are retargeted to the host, which
 * is exactly how we filter them out.
 */
export function trackPageFocus(
  host: HTMLElement,
  ref: Ref<HTMLElement | null>,
): () => void {
  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as Element | null
    if (target === host || host.contains(target as Node)) return
    if (isEditable(target)) ref.current = target
  }
  if (isEditable(document.activeElement)) {
    ref.current = document.activeElement as HTMLElement
  }
  document.addEventListener('focusin', onFocusIn, true)
  return () => document.removeEventListener('focusin', onFocusIn, true)
}

/**
 * Write text at the caret of a page field.
 *
 * For <input>/<textarea> the value is set through the native property setter
 * before dispatching `input`, otherwise React-controlled fields on the host
 * page ignore the change (React caches the previous value on the node).
 */
export function insertIntoPage(target: HTMLElement | null, text: string): boolean {
  if (!target || !target.isConnected) return false

  target.focus()

  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    const start = target.selectionStart ?? target.value.length
    const end = target.selectionEnd ?? target.value.length
    const next = target.value.slice(0, start) + text + target.value.slice(end)

    const proto =
      target instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    if (setter) setter.call(target, next)
    else target.value = next

    const caret = start + text.length
    target.setSelectionRange(caret, caret)
    target.dispatchEvent(new Event('input', { bubbles: true }))
    target.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }

  if (target.isContentEditable) {
    // execCommand is deprecated but remains the only reliable way to produce an
    // undoable, framework-visible insertion in a contenteditable host.
    const ok = document.execCommand('insertText', false, text)
    if (!ok) {
      const sel = window.getSelection()
      if (!sel || sel.rangeCount === 0) return false
      const range = sel.getRangeAt(0)
      range.deleteContents()
      range.insertNode(document.createTextNode(text))
      sel.collapseToEnd()
    }
    target.dispatchEvent(new InputEvent('input', { bubbles: true }))
    return true
  }

  return false
}
