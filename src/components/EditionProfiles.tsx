import {useState} from 'react'
import type {CompanionProfile} from './PlaceDossier'
import {BirthplaceSearch, type SelectedBirthplace} from './BirthplaceSearch'
import {validBirth} from '../lib/edition'

export type EditionProfilesProps = {
  capacity: number
  names: string[]
  selected: number
  onSelect: (index:number) => void
  onAdd: (profile:CompanionProfile) => void
  onClear: () => void
  onEdit: () => void
}

const blank: SelectedBirthplace = {name:'',country:'',lat:0,lon:0,tz:'UTC'}

export function EditionProfiles({capacity,names,selected,onSelect,onAdd,onClear,onEdit}:EditionProfilesProps) {
  const [editing,setEditing] = useState(false)
  const [label,setLabel] = useState('')
  const [date,setDate] = useState('')
  const [time,setTime] = useState('')
  const [place,setPlace] = useState(blank)
  const [choosing,setChoosing] = useState(false)
  const [error,setError] = useState('')
  const close = () => {
    setEditing(false)
    setError('')
    setLabel('')
    setTime('')
    setDate('')
    setPlace(blank)
    setChoosing(false)
  }
  const save = () => {
    const input = {birthDate:date, birthTime:time, city:place.name, country:place.country, tz:place.tz, lat:place.lat, lon:place.lon}
    if (choosing || !validBirth(input)) {
      setError('Check the date and time, then choose a birthplace from the list or apply coordinates.')
      return
    }
    onAdd({id:'reader-'+crypto.randomUUID(),label:label.trim() || place.name,birthInput:input})
    close()
  }
  return (
    <div className="edition-tools no-print">
      <div className="edition-choices" aria-label="My monographs">
        <strong>{names.length} of {capacity} {capacity > 1 ? 'charts' : 'chart'}</strong>
        {names.map((name,i) => (
          <button type="button" key={i} className="monograph-btn monograph-btn--ghost" title={name}
            aria-pressed={selected === i} onClick={() => onSelect(i)}>{i+1}. {name}</button>
        ))}
        {names.length < capacity && <button type="button" className="monograph-btn monograph-btn--gold"
          onClick={() => setEditing(true)}>{names.length === 1 ? 'Add partner chart' : 'Add chart'}</button>}
        <button type="button" className="monograph-btn monograph-btn--ghost" onClick={onEdit}>Edit charts</button>
        <button type="button" className="monograph-btn monograph-btn--ghost" onClick={onClear}>Clear tab details</button>
      </div>
      {editing && (
        <div className="edition-edit" role="dialog" aria-modal="true" aria-label="Add a chart">
          <div className="edition-panel">
            <h2>Add a chart</h2>
            <p>Each chart has a separate printable book. Your first two charts also share a city comparison.</p>
            <label>Chart label<input className="obs-input" maxLength={55} value={label} onChange={e => setLabel(e.target.value)} /></label>
            <label>Birth date<input type="date" className="obs-input" value={date} onChange={e => setDate(e.target.value)} /></label>
            <label>Birth time<input type="time" className="obs-input" value={time} onChange={e => setTime(e.target.value)} /></label>
            <BirthplaceSearch idPrefix="edition" value={place} onTyping={() => setChoosing(true)} onSelect={next => {setPlace(next); setChoosing(false)}} compact />
            {place.name && !choosing && <p>Selected birthplace · {place.name}, {place.tz}</p>}
            {error && <p role="alert">{error}</p>}
            <div className="edition-choices">
              <button type="button" className="monograph-btn monograph-btn--gold" onClick={save}>Create monograph</button>
              <button type="button" className="monograph-btn monograph-btn--ghost" onClick={close}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
