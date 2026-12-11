import type { ChangeEventHandler, MouseEventHandler } from 'react'

import { classes } from './classes.ts'

function Roll({ label }: { label: string }) {
  return (
    <span className="gl-roll">
      <span className="gl-roll__a">{label}</span>
      <span className="gl-roll__b" aria-hidden="true">
        {label}
      </span>
    </span>
  )
}

function Arrow() {
  return (
    <svg className="gl-arrow" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 12L12 4M5.5 4H12v6.5" />
    </svg>
  )
}

interface ActionProps {
  label: string
  href?: string
  download?: string
  disabled?: boolean
  onClick?: MouseEventHandler<HTMLElement>
}

function Action({
  className,
  label,
  href,
  download,
  disabled = false,
  onClick,
}: ActionProps & { className: string }) {
  if (href) {
    return (
      <a className={className} href={href} download={download} onClick={onClick}>
        <Roll label={label} />
        <Arrow />
      </a>
    )
  }

  return (
    <button
      className={className}
      type="button"
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
    >
      <Roll label={label} />
      <Arrow />
    </button>
  )
}

type ButtonVariant = 'accent' | 'inverse'
type ButtonSize = 'md' | 'lg'

interface ButtonProps extends ActionProps {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({ variant = 'accent', size = 'md', ...action }: ButtonProps) {
  return (
    <Action
      className={classes('gl-btn', 'label', `gl-btn--${variant}`, `gl-btn--${size}`)}
      {...action}
    />
  )
}

export function MoreLink(action: Omit<ActionProps, 'disabled'>) {
  return <Action className="gl-more label" {...action} />
}

interface CheckboxProps {
  id: string
  label: string
  name: string
  checked: boolean
  onChange: ChangeEventHandler<HTMLInputElement>
}

export function Checkbox({ id, label, name, checked, onChange }: CheckboxProps) {
  return (
    <label className="gl-check body" htmlFor={id}>
      <input
        type="checkbox"
        className="gl-check__box"
        id={id}
        name={name}
        checked={checked}
        onChange={onChange}
      />
      <span>{label}</span>
    </label>
  )
}

interface NoticeProps {
  status: string
  title: string
  body: string
}

export function DangerNotice({ status, title, body }: NoticeProps) {
  return (
    <div className="gl-notice gl-notice--danger" role="alert">
      <span className="gl-notice__status caption">
        <span className="gl-dot" aria-hidden="true" />
        {status}
      </span>
      <div className="gl-notice__content">
        <p className="gl-notice__title body">{title}</p>
        {body ? <p className="gl-notice__body small">{body}</p> : null}
      </div>
    </div>
  )
}

interface FeatureProps {
  number: string
  title: string
  body: string
  className?: string
}

export function Feature({ number, title, body, className }: FeatureProps) {
  return (
    <article className={classes('gl-feature', className)}>
      <span className="gl-feature__num numeral">{number}</span>
      <h2 className="gl-feature__title title">{title}</h2>
      <p className="gl-feature__body body">{body}</p>
    </article>
  )
}
