import express from 'express'
import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const app = express()
const PORT = 3000

app.use(express.json())

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const zaposleniciPath = path.join(__dirname, 'data', 'zaposlenici.json')


app.get('/zaposlenici', async (req, res) => {
  const {
    sortiraj_po_godinama,
    pozicija,
    godine_staža_min,
    godine_staža_max
  } = req.query

  if (
    sortiraj_po_godinama !== undefined &&
    sortiraj_po_godinama !== 'uzlazno' &&
    sortiraj_po_godinama !== 'silazno'
  ) {
    return res.status(400).json({
      message: 'Sortiranje mora biti uzlazno ili silazno.'
    })
  }

  const ispravanBroj = vrijednost =>
    typeof vrijednost === 'string' &&
    vrijednost.trim() !== '' &&
    Number.isInteger(Number(vrijednost)) &&
    Number(vrijednost) >= 0

  if (
    (godine_staža_min !== undefined && !ispravanBroj(godine_staža_min)) ||
    (godine_staža_max !== undefined && !ispravanBroj(godine_staža_max))
  ) {
    return res.status(400).json({
      message: 'Minimalni i maksimalni staž moraju biti nenegativni cijeli brojevi.'
    })
  }

  if (
    pozicija !== undefined &&
    (typeof pozicija !== 'string' || !pozicija.trim())
  ) {
    return res.status(400).json({
      message: 'Pozicija mora biti neprazan tekst.'
    })
  }

  if (
    godine_staža_min !== undefined &&
    godine_staža_max !== undefined &&
    Number(godine_staža_min) > Number(godine_staža_max)
  ) {
    return res.status(400).json({
      message: 'Minimalni staž ne može biti veći od maksimalnog.'
    })
  }

  try {
    const data = await fs.readFile(zaposleniciPath, 'utf8')
    let zaposlenici = JSON.parse(data)

    if (!Array.isArray(zaposlenici)) {
      return res.status(500).json({
        message: 'Neispravan format datoteke zaposlenici.json.'
      })
    }

    if (zaposlenici.length === 0) {
      return res.status(404).json({
        message: 'Nema pronađenih zaposlenika.'
      })
    }

    if (pozicija !== undefined) {
      zaposlenici = zaposlenici.filter(z =>
        z.pozicija.toLowerCase() === pozicija.trim().toLowerCase()
      )
    }

    if (godine_staža_min !== undefined) {
      zaposlenici = zaposlenici.filter(z =>
        z['godine_staža'] >= Number(godine_staža_min)
      )
    }

    if (godine_staža_max !== undefined) {
      zaposlenici = zaposlenici.filter(z =>
        z['godine_staža'] <= Number(godine_staža_max)
      )
    }
  
    if (sortiraj_po_godinama === 'uzlazno') {
      zaposlenici.sort((a, b) =>
        a['godine_staža'] - b['godine_staža']
      )
    }

    if (sortiraj_po_godinama === 'silazno') {
      zaposlenici.sort((a, b) =>
        b['godine_staža'] - a['godine_staža']
      )
    }

    if (zaposlenici.length === 0) {
      return res.status(404).json({
        message: 'Nema zaposlenika koji odgovaraju zadanim kriterijima.'
      })
    }

    return res.status(200).json(zaposlenici)
  } catch (error) {
    console.error('Greška pri dohvaćanju zaposlenika:', error)

    return res.status(500).json({
      message: 'Greška pri dohvaćanju zaposlenika.'
    })
  }
})

app.get('/zaposlenici/:id', async (req, res) => {
  const idTekst = req.params.id
  const id = Number(idTekst)

  if (
    !/^[1-9]\d*$/.test(idTekst) ||
    !Number.isSafeInteger(id)
  ) {
    return res.status(400).json({
      message: 'ID zaposlenika mora biti pozitivan cijeli broj.'
    })
  }

  try {
    const data = await fs.readFile(zaposleniciPath, 'utf8')
    const zaposlenici = JSON.parse(data)

    if (!Array.isArray(zaposlenici)) {
      return res.status(500).json({
        message: 'Neispravan format datoteke zaposlenici.json.'
      })
    }

    const zaposlenik = zaposlenici.find(z => z.id === id)

    if (!zaposlenik) {
      return res.status(404).json({
        message: 'Zaposlenik s traženim ID-jem nije pronađen.'
      })
    }

    return res.status(200).json(zaposlenik)
  } catch (error) {
    console.error('Greška pri dohvaćanju zaposlenika:', error)

    return res.status(500).json({
      message: 'Greška pri dohvaćanju zaposlenika.'
    })
  }
})

app.post('/zaposlenici', async (req, res) => {
  const { ime, prezime, pozicija } = req.body || {}
  const godine_staža = req.body?.['godine_staža']

  if (
    typeof ime !== 'string' || !ime.trim() ||
    typeof prezime !== 'string' || !prezime.trim() ||
    typeof pozicija !== 'string' || !pozicija.trim() ||
    !Number.isInteger(godine_staža) ||
    godine_staža < 0
  ) {
    return res.status(400).json({
      message: 'Neispravni podaci. Unesite ime, prezime, poziciju i godine staža.'
    })
  }

  try {
    const data = await fs.readFile(zaposleniciPath, 'utf8')
    const zaposlenici = JSON.parse(data)

    if (!Array.isArray(zaposlenici)) {
      return res.status(500).json({
        message: 'Neispravan format datoteke zaposlenici.json.'
      })
    }

    const noviId = zaposlenici.length > 0
      ? Math.max(...zaposlenici.map(z => z.id)) + 1
      : 1

    const noviZaposlenik = {
      id: noviId,
      ime: ime.trim(),
      prezime: prezime.trim(),
      godine_staža,
      pozicija: pozicija.trim()
    }

    zaposlenici.push(noviZaposlenik)

    await fs.writeFile(
      zaposleniciPath,
      JSON.stringify(zaposlenici, null, 2),
      'utf8'
    )

    return res.status(201).json({
      message: 'Zaposlenik je uspješno dodan.',
      zaposlenik: noviZaposlenik
    })
  } catch (error) {
    console.error('Greška pri spremanju zaposlenika:', error)

    return res.status(500).json({
      message: 'Greška pri spremanju zaposlenika.'
    })
  }
})

app.listen(PORT, () => {
  console.log(`Poslužitelj je pokrenut na http://localhost:${PORT}`)
})
