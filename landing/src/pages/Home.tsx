import { AvisoInstalar } from '../components/AvisoInstalar'
import { CategoryBand } from '../components/CategoryBand'
import { DownloadCta } from '../components/DownloadCta'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { Hero } from '../components/Hero'
import { HowItWorks } from '../components/HowItWorks'
import { Nearby } from '../components/Nearby'
import { PhoneMockups } from '../components/PhoneMockups'
import { PhotoCompare } from '../components/PhotoCompare'
import { TrustFaq } from '../components/TrustFaq'

/** Landing de marca: hero, cómo funciona, la app en 3 pantallas, fotos pro, cerca de ti, confianza + FAQ y descarga. */
export function Home() {
  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <Header />
      <main id="contenido">
        <Hero />
        <CategoryBand />
        <HowItWorks />
        <PhoneMockups />
        <PhotoCompare />
        <Nearby />
        <TrustFaq />
        <DownloadCta />
      </main>
      <Footer />
      <AvisoInstalar />
    </>
  )
}
