import React from 'react'
import GlossIcon from './ui/GlossIcon'
import { IconVerified, IconAward, IconStar, IconZap } from './icons/AppIcons'

const items = [
  { Icon: IconVerified, label: 'Verified Travel Agent' },
  { Icon: IconAward, label: 'Chevening Scholar' },
  { Icon: IconStar, label: '4.9★ Reviews', variant: 'gold' },
  { Icon: IconZap, label: 'Fast Response' },
]

export default function TrustBar() {
  return (
    <div className="bg-white py-5 shadow-sm border-y border-white/5">
      <div className="max-w-6xl mx-auto px-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 text-sm">
        {items.map(({ Icon, label, variant = 'teal' }) => (
          <div key={label} className="flex items-center gap-3">
            <GlossIcon size="sm" variant={variant}>
              <Icon />
            </GlossIcon>
            <span className="text-slate-300 font-medium">{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
