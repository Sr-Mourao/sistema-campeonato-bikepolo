import { MapPin, Navigation } from 'lucide-react'
import './HomeLocal.css'

// Local do campeonato na Home (público). Link curto enviado pela organização; o mapa
// incorporado usa a busca do Google Maps (sem chave de API).
const LOCAL = {
  nome: 'Quadra de Bike Polo',
  endereco: 'Av. Sete de Setembro, 740 - Cristo Rei',
  cidade: 'Curitiba - PR, 80045-385',
  link: 'https://share.google/yc3NZPuKuvCr4SnEJ',
  embed: 'https://maps.google.com/maps?q=' + encodeURIComponent('QUADRA DE BIKE POLO, Av. Sete de Setembro, 740, Cristo Rei, Curitiba - PR') + '&z=16&output=embed',
}

export default function HomeLocal() {
  return (
    <section className="home-local" aria-labelledby="home-local-titulo">
      <div className="home-local-inner">
        <div className="home-local-info">
          <p className="home-local-eyebrow">Onde acontece</p>
          <h2 id="home-local-titulo" className="home-local-title">{LOCAL.nome}</h2>
          <address className="home-local-address">
            <MapPin size={22} strokeWidth={2.2} aria-hidden="true" />
            <span>{LOCAL.endereco}<br />{LOCAL.cidade}</span>
          </address>
          <p className="home-local-note">Traga a torcida! Os horários dos jogos ficam na página do torneio.</p>
          <a className="home-local-btn" href={LOCAL.link} target="_blank" rel="noopener noreferrer">
            <Navigation size={18} strokeWidth={2.4} aria-hidden="true" /> Como chegar
          </a>
        </div>
        <div className="home-local-map">
          <iframe
            title={`Mapa: ${LOCAL.nome}, ${LOCAL.endereco}, ${LOCAL.cidade}`}
            src={LOCAL.embed}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </div>
    </section>
  )
}
