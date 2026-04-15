import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

const INITIAL_SETTINGS = {
  baseLatency: 650,
  jitter: 220,
  loss: 8,
  speed: 1,
  subscribers: 4,
  rrAutoInterval: 1600,
  psAutoInterval: 1800,
}

const INITIAL_RR_METRICS = {
  sent: 0,
  received: 0,
  dropped: 0,
  totalLatency: 0,
}

const INITIAL_PS_METRICS = {
  published: 0,
  delivered: 0,
  dropped: 0,
  fanoutTarget: 0,
}

const rrNodes = {
  client: { id: 'client', label: 'Client App', x: 12, y: 55 },
  server: { id: 'server', label: 'API Server', x: 88, y: 55 },
}

function createSubscriberNodes(count) {
  if (count <= 1) {
    return [{ id: 'sub-1', label: 'Subscriber 1', x: 88, y: 50 }]
  }

  const step = 60 / (count - 1)
  return Array.from({ length: count }, (_, index) => ({
    id: `sub-${index + 1}`,
    label: `Subscriber ${index + 1}`,
    x: 88,
    y: 20 + step * index,
  }))
}

function prettyMs(value) {
  return `${Math.round(value)} ms`
}

function App() {
  const [settings, setSettings] = useState(INITIAL_SETTINGS)
  const [rrAuto, setRrAuto] = useState(false)
  const [psAuto, setPsAuto] = useState(false)
  const [rrMetrics, setRrMetrics] = useState(INITIAL_RR_METRICS)
  const [psMetrics, setPsMetrics] = useState(INITIAL_PS_METRICS)
  const [inFlight, setInFlight] = useState([])
  const [logs, setLogs] = useState([])
  const [clock, setClock] = useState(Date.now())

  const settingsRef = useRef(settings)
  const startTimeRef = useRef(Date.now())
  const timeoutIdsRef = useRef([])
  const rrCounterRef = useRef(0)
  const psCounterRef = useRef(0)
  const logCounterRef = useRef(0)
  const messageCounterRef = useRef(0)

  const subscriberNodes = useMemo(
    () => createSubscriberNodes(settings.subscribers),
    [settings.subscribers],
  )

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    const id = setInterval(() => {
      setClock(Date.now())
    }, 1000)

    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    return () => {
      timeoutIdsRef.current.forEach((id) => clearTimeout(id))
      timeoutIdsRef.current = []
    }
  }, [])

  function scheduleTask(task, delay) {
    const id = setTimeout(() => {
      task()
    }, delay)

    timeoutIdsRef.current.push(id)
    return id
  }

  function addLog(model, message, level = 'info') {
    const modelPrefix = model === 'rr' ? 'Request-Response' : 'Publish-Subscribe'
    const id = ++logCounterRef.current

    setLogs((prev) => [
      {
        id,
        model,
        level,
        message: `${modelPrefix}: ${message}`,
        time: new Date().toLocaleTimeString('id-ID'),
      },
      ...prev,
    ].slice(0, 60))
  }

  function randomDuration() {
    const { baseLatency, jitter, speed } = settingsRef.current
    const noise = (Math.random() * 2 - 1) * jitter
    return Math.max(110, (baseLatency + noise) / speed)
  }

  function transmitMessage({ model, from, to, label, allowLoss = true, onArrive, onDrop }) {
    const duration = randomDuration()
    const shouldDrop = allowLoss && Math.random() < settingsRef.current.loss / 100

    if (shouldDrop) {
      onDrop?.()
      return
    }

    const id = ++messageCounterRef.current
    setInFlight((prev) => [...prev, { id, model, from, to, label, duration }])

    scheduleTask(() => {
      setInFlight((prev) => prev.filter((message) => message.id !== id))
      onArrive?.()
    }, duration)
  }

  function sendRequestResponse() {
    const requestId = ++rrCounterRef.current
    const sentAt = Date.now()

    setRrMetrics((prev) => ({ ...prev, sent: prev.sent + 1 }))
    addLog('rr', `REQ-${requestId} dikirim dari Client ke API Server`)

    transmitMessage({
      model: 'rr',
      from: rrNodes.client,
      to: rrNodes.server,
      label: `REQ-${requestId}`,
      onDrop: () => {
        setRrMetrics((prev) => ({ ...prev, dropped: prev.dropped + 1 }))
        addLog('rr', `REQ-${requestId} gagal tiba di API Server`, 'warn')
      },
      onArrive: () => {
        addLog('rr', `REQ-${requestId} diterima API Server, proses bisnis dimulai`)
        const processingTime = (260 + Math.random() * 540) / settingsRef.current.speed

        scheduleTask(() => {
          addLog('rr', `RESP-${requestId} dikirim balik ke Client`)
          transmitMessage({
            model: 'rr',
            from: rrNodes.server,
            to: rrNodes.client,
            label: `RESP-${requestId}`,
            onDrop: () => {
              setRrMetrics((prev) => ({ ...prev, dropped: prev.dropped + 1 }))
              addLog('rr', `RESP-${requestId} hilang di jaringan`, 'warn')
            },
            onArrive: () => {
              const latency = Date.now() - sentAt
              setRrMetrics((prev) => ({
                ...prev,
                received: prev.received + 1,
                totalLatency: prev.totalLatency + latency,
              }))
              addLog('rr', `RESP-${requestId} diterima Client, latency end-to-end ${prettyMs(latency)}`)
            },
          })
        }, processingTime)
      },
    })
  }

  function publishEvent() {
    const eventId = ++psCounterRef.current
    const subscribers = createSubscriberNodes(settingsRef.current.subscribers)

    setPsMetrics((prev) => ({
      ...prev,
      published: prev.published + 1,
      fanoutTarget: prev.fanoutTarget + subscribers.length,
    }))

    addLog('ps', `EVENT-${eventId} dipublish ke Broker`)

    transmitMessage({
      model: 'ps',
      from: { id: 'publisher', label: 'Publisher', x: 12, y: 20 },
      to: { id: 'broker', label: 'Message Broker', x: 50, y: 20 },
      label: `EVENT-${eventId}`,
      onDrop: () => {
        setPsMetrics((prev) => ({
          ...prev,
          dropped: prev.dropped + subscribers.length,
        }))
        addLog('ps', `EVENT-${eventId} tidak sampai ke Broker, semua subscriber kehilangan event`, 'warn')
      },
      onArrive: () => {
        addLog('ps', `EVENT-${eventId} diterima Broker dan difanout ke ${subscribers.length} subscriber`)

        subscribers.forEach((subscriber) => {
          transmitMessage({
            model: 'ps',
            from: { id: 'broker', label: 'Message Broker', x: 50, y: 20 },
            to: subscriber,
            label: `E${eventId} -> ${subscriber.label.split(' ')[1]}`,
            onDrop: () => {
              setPsMetrics((prev) => ({ ...prev, dropped: prev.dropped + 1 }))
              addLog('ps', `EVENT-${eventId} gagal ke ${subscriber.label}`, 'warn')
            },
            onArrive: () => {
              setPsMetrics((prev) => ({ ...prev, delivered: prev.delivered + 1 }))
              addLog('ps', `EVENT-${eventId} diterima ${subscriber.label}`)
            },
          })
        })
      },
    })
  }

  useEffect(() => {
    if (!rrAuto) {
      return undefined
    }

    const id = setInterval(() => {
      sendRequestResponse()
    }, settings.rrAutoInterval)

    return () => clearInterval(id)
  }, [rrAuto, settings.rrAutoInterval])

  useEffect(() => {
    if (!psAuto) {
      return undefined
    }

    const id = setInterval(() => {
      publishEvent()
    }, settings.psAutoInterval)

    return () => clearInterval(id)
  }, [psAuto, settings.psAutoInterval])

  function burstTraffic() {
    for (let index = 0; index < 5; index += 1) {
      scheduleTask(() => sendRequestResponse(), index * 220)
      scheduleTask(() => publishEvent(), index * 220)
    }
  }

  function resetSimulation() {
    timeoutIdsRef.current.forEach((id) => clearTimeout(id))
    timeoutIdsRef.current = []

    rrCounterRef.current = 0
    psCounterRef.current = 0
    messageCounterRef.current = 0
    logCounterRef.current = 0
    startTimeRef.current = Date.now()

    setRrAuto(false)
    setPsAuto(false)
    setInFlight([])
    setLogs([])
    setRrMetrics(INITIAL_RR_METRICS)
    setPsMetrics(INITIAL_PS_METRICS)
    setClock(Date.now())
  }

  const elapsedSeconds = Math.max(1, (clock - startTimeRef.current) / 1000)
  const rrAvgLatency = rrMetrics.received > 0 ? rrMetrics.totalLatency / rrMetrics.received : 0
  const rrReliability = rrMetrics.sent > 0 ? (rrMetrics.received / rrMetrics.sent) * 100 : 0
  const rrThroughput = rrMetrics.received / elapsedSeconds

  const psDeliveryRate = psMetrics.fanoutTarget > 0
    ? (psMetrics.delivered / psMetrics.fanoutTarget) * 100
    : 0
  const psThroughput = psMetrics.delivered / elapsedSeconds

  const comparisonInsight =
    rrAvgLatency > 0 && psThroughput > rrThroughput
      ? 'Publish-Subscribe lebih unggul untuk distribusi event massal, sementara Request-Response memberikan kontrol alur yang lebih ketat.'
      : 'Request-Response lebih stabil pada trafik saat ini, namun Publish-Subscribe tetap lebih efisien untuk fanout ke banyak subscriber.'

  return (
    <main className="app-shell">
      <header className="hero-panel">
        <p className="eyebrow">Simulasi Interaktif Sistem Terdistribusi</p>
        <h1>Komparasi Request-Response dan Publish-Subscribe</h1>
        <p className="lead">
          Skenario dunia nyata: platform Smart Campus mengirim data sensor IoT ke layanan analitik,
          dashboard operasional, dan notifikasi mobile secara bersamaan.
        </p>
      </header>

      <section className="control-panel">
        <div className="button-row">
          <button type="button" onClick={sendRequestResponse}>Kirim Request-Response</button>
          <button type="button" onClick={publishEvent}>Publish Event</button>
          <button type="button" onClick={burstTraffic}>Burst Campuran x5</button>
          <button type="button" className="ghost" onClick={resetSimulation}>Reset Simulasi</button>
        </div>

        <div className="button-row">
          <button
            type="button"
            className={rrAuto ? 'active' : ''}
            onClick={() => setRrAuto((value) => !value)}
          >
            Auto RR: {rrAuto ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className={psAuto ? 'active' : ''}
            onClick={() => setPsAuto((value) => !value)}
          >
            Auto Pub-Sub: {psAuto ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="slider-grid">
          <label>
            Base Latency ({settings.baseLatency} ms)
            <input
              type="range"
              min="200"
              max="2000"
              step="10"
              value={settings.baseLatency}
              onChange={(event) => setSettings((prev) => ({ ...prev, baseLatency: Number(event.target.value) }))}
            />
          </label>

          <label>
            Jitter ({settings.jitter} ms)
            <input
              type="range"
              min="0"
              max="1000"
              step="10"
              value={settings.jitter}
              onChange={(event) => setSettings((prev) => ({ ...prev, jitter: Number(event.target.value) }))}
            />
          </label>

          <label>
            Packet Loss ({settings.loss}%)
            <input
              type="range"
              min="0"
              max="40"
              step="1"
              value={settings.loss}
              onChange={(event) => setSettings((prev) => ({ ...prev, loss: Number(event.target.value) }))}
            />
          </label>

          <label>
            Kecepatan Simulasi ({settings.speed.toFixed(1)}x)
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.1"
              value={settings.speed}
              onChange={(event) => setSettings((prev) => ({ ...prev, speed: Number(event.target.value) }))}
            />
          </label>

          <label>
            Jumlah Subscriber ({settings.subscribers})
            <input
              type="range"
              min="2"
              max="8"
              step="1"
              value={settings.subscribers}
              onChange={(event) => setSettings((prev) => ({ ...prev, subscribers: Number(event.target.value) }))}
            />
          </label>

          <label>
            Interval Auto RR ({settings.rrAutoInterval} ms)
            <input
              type="range"
              min="400"
              max="3000"
              step="100"
              value={settings.rrAutoInterval}
              onChange={(event) => setSettings((prev) => ({ ...prev, rrAutoInterval: Number(event.target.value) }))}
            />
          </label>

          <label>
            Interval Auto Pub-Sub ({settings.psAutoInterval} ms)
            <input
              type="range"
              min="400"
              max="3000"
              step="100"
              value={settings.psAutoInterval}
              onChange={(event) => setSettings((prev) => ({ ...prev, psAutoInterval: Number(event.target.value) }))}
            />
          </label>
        </div>
      </section>

      <section className="model-grid">
        <article className="model-card rr-card">
          <h2>Model 1: Request-Response</h2>
          <p>Komunikasi sinkron satu-permintaan satu-respons antara Client dan API Server.</p>
          <div className="topology">
            <svg className="links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <line x1="12" y1="55" x2="88" y2="55" />
            </svg>
            <div className="node" style={{ left: '12%', top: '55%' }}>{rrNodes.client.label}</div>
            <div className="node" style={{ left: '88%', top: '55%' }}>{rrNodes.server.label}</div>

            {inFlight
              .filter((message) => message.model === 'rr')
              .map((message) => (
                <div
                  key={message.id}
                  className="packet rr-packet"
                  style={{
                    '--x1': `${message.from.x}%`,
                    '--y1': `${message.from.y}%`,
                    '--x2': `${message.to.x}%`,
                    '--y2': `${message.to.y}%`,
                    '--duration': `${message.duration}ms`,
                  }}
                >
                  {message.label}
                </div>
              ))}
          </div>

          <ul className="metric-list">
            <li>Request terkirim: <strong>{rrMetrics.sent}</strong></li>
            <li>Response diterima: <strong>{rrMetrics.received}</strong></li>
            <li>Paket hilang: <strong>{rrMetrics.dropped}</strong></li>
            <li>Rata-rata latency: <strong>{rrMetrics.received ? prettyMs(rrAvgLatency) : '-'}</strong></li>
            <li>Reliabilitas: <strong>{rrReliability.toFixed(1)}%</strong></li>
            <li>Throughput: <strong>{rrThroughput.toFixed(2)} response/detik</strong></li>
          </ul>
        </article>

        <article className="model-card ps-card">
          <h2>Model 2: Publish-Subscribe</h2>
          <p>Komunikasi event-driven asinkron melalui Broker dengan fanout ke banyak subscriber.</p>
          <div className="topology">
            <svg className="links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <line x1="12" y1="20" x2="50" y2="20" />
              {subscriberNodes.map((subscriber) => (
                <line key={subscriber.id} x1="50" y1="20" x2={subscriber.x} y2={subscriber.y} />
              ))}
            </svg>

            <div className="node" style={{ left: '12%', top: '20%' }}>Publisher</div>
            <div className="node broker" style={{ left: '50%', top: '20%' }}>Broker</div>
            {subscriberNodes.map((subscriber) => (
              <div key={subscriber.id} className="node subscriber" style={{ left: `${subscriber.x}%`, top: `${subscriber.y}%` }}>
                {subscriber.label}
              </div>
            ))}

            {inFlight
              .filter((message) => message.model === 'ps')
              .map((message) => (
                <div
                  key={message.id}
                  className="packet ps-packet"
                  style={{
                    '--x1': `${message.from.x}%`,
                    '--y1': `${message.from.y}%`,
                    '--x2': `${message.to.x}%`,
                    '--y2': `${message.to.y}%`,
                    '--duration': `${message.duration}ms`,
                  }}
                >
                  {message.label}
                </div>
              ))}
          </div>

          <ul className="metric-list">
            <li>Event dipublish: <strong>{psMetrics.published}</strong></li>
            <li>Total target fanout: <strong>{psMetrics.fanoutTarget}</strong></li>
            <li>Delivery sukses: <strong>{psMetrics.delivered}</strong></li>
            <li>Delivery gagal: <strong>{psMetrics.dropped}</strong></li>
            <li>Delivery rate: <strong>{psDeliveryRate.toFixed(1)}%</strong></li>
            <li>Throughput: <strong>{psThroughput.toFixed(2)} pesan/detik</strong></li>
          </ul>
        </article>
      </section>

      <section className="comparison-panel">
        <h2>Perbandingan Perilaku Model</h2>
        <div className="comparison-grid">
          <p>
            <span>Waktu simulasi berjalan</span>
            <strong>{elapsedSeconds.toFixed(1)} detik</strong>
          </p>
          <p>
            <span>Latensi RR</span>
            <strong>{rrMetrics.received ? prettyMs(rrAvgLatency) : 'Belum ada data'}</strong>
          </p>
          <p>
            <span>Skala fanout Pub-Sub</span>
            <strong>{settings.subscribers} subscriber aktif</strong>
          </p>
          <p>
            <span>Insight otomatis</span>
            <strong>{comparisonInsight}</strong>
          </p>
        </div>
      </section>

      <section className="log-panel">
        <h2>Urutan Pesan dan Event Log</h2>
        <div className="log-list" role="log" aria-live="polite">
          {logs.length === 0 && <p className="log-empty">Belum ada event. Klik tombol kirim untuk memulai simulasi.</p>}
          {logs.map((log) => (
            <div key={log.id} className={`log-item ${log.level}`}>
              <span>{log.time}</span>
              <p>{log.message}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

export default App
