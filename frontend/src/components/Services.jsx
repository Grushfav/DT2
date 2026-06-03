import React from 'react'
import GlossIcon from './ui/GlossIcon'
import { IconPlane, IconPassport, IconHotel, IconUsers } from './icons/AppIcons'

const services = [
  { Icon: IconPlane, title: 'Flights', desc: 'Tell us your travel details and we will get you there.', action: 'booking', service: 'Flights' },
  { Icon: IconPassport, title: 'Visa & Passport', desc: 'Fast, secure document help.', action: 'visa' },
  { Icon: IconHotel, title: 'Hotels', desc: 'Local and internation hotel booking services, tell us the details', action: 'booking', service: 'Hotels' },
  { Icon: IconUsers, title: 'Group Travel', desc: 'Events, conferences & corporate packages.', action: 'booking', service: 'Group Travel' },
]

export default function Services({ 
  onPassportClick = () => {}, 
  onBookingClick = () => {},
  onVisaClick = () => {}
}) {
  const handleClick = (action, service) => {
    if (action === 'passport') {
      onPassportClick()
    } else if (action === 'visa') {
      onVisaClick()
    } else {
      onBookingClick(service)
    }
  }

  return (
    <section className="py-12">
      <div className="max-w-6xl mx-auto px-6">
        <h3 className="text-2xl font-semibold mb-6">Visa & Services</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {services.map(({ Icon, title, desc, action, service }) => (
            <div key={title} className="p-5 bg-white rounded-xl shadow flex flex-col gap-3 items-start hover:shadow-lg transition-shadow">
              <GlossIcon size="md" variant="teal" className="gloss-icon--interactive">
                <Icon />
              </GlossIcon>
              <div className="font-semibold">{title}</div>
              <div className="text-sm text-slate-600">{desc}</div>
              <button 
                type="button"
                onClick={() => handleClick(action, service)}
                className="mt-auto w-full bg-teal/20 hover:bg-teal/30 text-teal font-semibold py-2.5 px-4 rounded-lg border border-teal/30 transition-colors"
              >
                Get Started
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
