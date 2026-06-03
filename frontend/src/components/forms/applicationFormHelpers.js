import { submitLead } from './submitLead'

export async function submitStructuredLead({
  name,
  phone,
  email,
  service,
  notes,
  userId,
  formPayload,
}) {
  return submitLead({
    name,
    phone,
    email,
    service,
    notes,
    userId,
    formPayload,
  })
}

export function passportNotes(data) {
  return (
    `PASSPORT APPLICATION FORM\n\n` +
    `Full Name: ${data.fullName}\n` +
    `Other Names: ${data.otherNames || 'N/A'}\n` +
    `Date of Birth: ${data.dateOfBirth}\n` +
    `Place of Birth: ${data.placeOfBirth}\n` +
    `Nationality: ${data.nationality}\n` +
    `Marital Status: ${data.maritalStatus}\n` +
    `Residential Address: ${data.residentialAddress}\n` +
    `Phone: ${data.phone}\n` +
    `Email: ${data.email}\n` +
    `Passport Number: ${data.passportNumber || 'N/A'}\n` +
    `Date of Issue: ${data.dateOfIssue || 'N/A'}\n` +
    `Date of Expiry: ${data.dateOfExpiry || 'N/A'}\n` +
    `Parents' Full Names: ${data.parentsFullNames || 'N/A'}\n` +
    `Emergency Contact: ${data.emergencyContact || 'N/A'}\n`
  )
}

export function usaVisaNotes(data) {
  return (
    `USA VISA (DS-160) APPLICATION FORM\n\n` +
    `PERSONAL HISTORY:\n` +
    `Full Name (Passport): ${data.fullName}\n` +
    `All Names Ever Used: ${data.allNamesUsed || 'N/A'}\n` +
    `Date & Place of Birth: ${data.dateOfBirth} - ${data.placeOfBirth}\n` +
    `Other Citizenships: ${data.otherCitizenships || 'N/A'}\n` +
    `National ID Number: ${data.nationalIdNumber || 'N/A'}\n` +
    `Social Media Handles (Last 5 Years): ${data.socialMediaHandles || 'N/A'}\n\n` +
    `TRAVEL HISTORY:\n` +
    `Previous Travel to USA: ${data.previousUSTravel || 'N/A'}\n` +
    `US Refusals or Overstays: ${data.usRefusalsOverstays || 'N/A'}\n` +
    `Countries Visited (Last 5 Years): ${data.countriesVisited || 'N/A'}\n\n` +
    `EMPLOYMENT HISTORY (5 YEARS):\n` +
    `Current Employer Name: ${data.currentEmployerName}\n` +
    `Current Employer Address: ${data.currentEmployerAddress || 'N/A'}\n` +
    `Job Title: ${data.jobTitle}\n` +
    `Job Duties: ${data.jobDuties || 'N/A'}\n` +
    `Monthly Income: ${data.monthlyIncome || 'N/A'}\n` +
    `Previous Employers: ${data.previousEmployers || 'N/A'}\n\n` +
    `SECURITY & BACKGROUND:\n` +
    `Arrests or Convictions: ${data.arrestsConvictions || 'N/A'}\n` +
    `Immigration Violations: ${data.immigrationViolations || 'N/A'}\n` +
    `Military / Law Enforcement Service: ${data.militaryService || 'N/A'}`
  )
}

export function canadaVisaNotes(data) {
  return (
    `CANADA VISITOR VISA APPLICATION FORM\n\n` +
    Object.entries(data)
      .filter(([k]) => k !== 'declarationAccepted')
      .map(([k, v]) => `${k}: ${v || 'N/A'}`)
      .join('\n')
  )
}

export function ukVisaNotes(data) {
  return (
    `UK VISITOR VISA APPLICATION FORM\n\n` +
    Object.entries(data)
      .filter(([k]) => k !== 'declarationAccepted')
      .map(([k, v]) => `${k}: ${v || 'N/A'}`)
      .join('\n')
  )
}
