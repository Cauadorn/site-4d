(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Tema claro/escuro ---------- */
  const toggle = $('.theme-toggle');
  if (toggle) toggle.addEventListener('click', () => {
    const t = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = t;
    try { localStorage.setItem('tema-4d-v2', t); } catch (e) {}
    dispatchEvent(new CustomEvent('themechange'));
  });

  /* ---------- Menu: suspenso de segmentos e menu do celular ---------- */
  const more = $('.nav-more');
  if (more) {
    const mb = $('.nav-more-btn', more);
    mb.addEventListener('click', () => mb.setAttribute('aria-expanded', String(more.classList.toggle('is-open'))));
    document.addEventListener('click', (e) => { if (!more.contains(e.target)) { more.classList.remove('is-open'); mb.setAttribute('aria-expanded', 'false'); } });
  }
  const burger = $('.menu-btn');
  if (burger) {
    // o menu do celular é montado a partir dos mesmos links do menu de cima
    const panel = document.createElement('nav');
    panel.className = 'mobile-menu'; panel.hidden = true; panel.setAttribute('aria-label', 'Menu');
    $$('.nav > a').forEach((l) => panel.appendChild(l.cloneNode(true)));
    const seg = $$('.nav-menu a');
    if (seg.length) { panel.appendChild(document.createElement('hr')); seg.forEach((l) => panel.appendChild(l.cloneNode(true))); }
    $('.top').after(panel);
    const setOpen = (on) => { panel.hidden = !on; burger.setAttribute('aria-expanded', String(on)); };
    burger.addEventListener('click', (e) => { e.stopPropagation(); setOpen(panel.hidden); });
    panel.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('click', (e) => { if (!panel.contains(e.target)) setOpen(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  }

  /* ---------- Abas (vale para qualquer grupo de abas da página) ---------- */
  function onTabShown(panel) {
    if (!panel) return;
    const charts = $('[data-charts]', panel);
    if (charts) playCharts(charts);
    if (panel.closest('#metodo')) { if ($('.steps', panel)) startSteps(); else stopSteps(); }
  }
  const tabGroups = $$('[role="tablist"]').map((list) => {
    const tabs = $$('[role="tab"]', list), ink = $('.tab-ink', list);
    const current = () => tabs.find((t) => t.getAttribute('aria-selected') === 'true');
    const moveInk = (tab = current()) => {
      if (!ink || !tab) return;
      ink.style.width = tab.offsetWidth + 'px';
      ink.style.transform = `translateX(${tab.offsetLeft}px)`;
    };
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      moveInk(tab);
      if (focus) tab.focus();
      if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: tab.offsetLeft - 24, behavior: 'smooth' });
      onTabShown(document.getElementById(tab.getAttribute('aria-controls')));
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        select(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true);
      });
    });
    moveInk();
    new ResizeObserver(() => moveInk()).observe(list);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveInk());
    return { list, tabs, select, current };
  });
  const selectTabById = (id) => {
    const t = document.getElementById(id), g = t && tabGroups.find((x) => x.tabs.includes(t));
    if (g) g.select(t);
  };
  // Links do menu que abrem uma aba específica
  $$('[data-go-tab]').forEach((a) => a.addEventListener('click', () => selectTabById('tab-' + a.dataset.goTab)));
  // Vindo de outra página (cases.html), o endereço diz qual aba abrir
  const aba = new URLSearchParams(location.search).get('aba');
  if (aba) selectTabById('tab-' + aba);

  /* ---------- Cases: clicar numa peça abre em tela cheia, com setas ---------- */
  const lb = $('.lightbox');
  if (lb) {
    const img = $('img', lb), vid = $('video', lb);
    let set = [], at = 0;
    const show = (i) => {
      at = (i + set.length) % set.length;
      const el = set[at], isVideo = !!el.dataset.video;
      vid.pause();
      img.hidden = isVideo; vid.hidden = !isVideo;
      if (isVideo) { vid.poster = el.dataset.full; vid.src = el.dataset.video; vid.play().catch(() => {}); }
      else { vid.src = ''; img.src = el.dataset.full; img.alt = el.getAttribute('aria-label') || ''; }
    };
    const close = () => { vid.pause(); vid.src = ''; lb.hidden = true; img.src = ''; document.body.style.overflow = ''; };
    $$('.feed').forEach((feed) => {
      const items = $$('.post', feed);
      items.forEach((b, i) => b.addEventListener('click', () => { set = items; lb.hidden = false; document.body.style.overflow = 'hidden'; show(i); }));
    });
    $('.lb-prev', lb).addEventListener('click', (e) => { e.stopPropagation(); show(at - 1); });
    $('.lb-next', lb).addEventListener('click', (e) => { e.stopPropagation(); show(at + 1); });
    $('.lb-close', lb).addEventListener('click', close);
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
    addEventListener('keydown', (e) => {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(at + 1);
      if (e.key === 'ArrowLeft') show(at - 1);
    });
  }

  /* ---------- Sanfona ---------- */
  $$('.acc').forEach((acc) => {
    const items = $$('.acc-item', acc);
    items.forEach((it) => $('.acc-head', it).addEventListener('click', () => {
      const open = !it.classList.contains('is-open');
      items.forEach((o) => { o.classList.remove('is-open'); $('.acc-head', o).setAttribute('aria-expanded', 'false'); });
      if (open) { it.classList.add('is-open'); $('.acc-head', it).setAttribute('aria-expanded', 'true'); }
    }));
  });

  /* ---------- Passo a passo de growth: avança sozinho, clique escolhe ---------- */
  const steps = $$('.step'), bar = $('.steps-bar i');
  let stepI = -1, stepTimer = 0;
  function setStep(i) {
    stepI = i;
    steps.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.classList.toggle('is-done', k < i); });
    if (bar) bar.style.setProperty('--p', String((i + 1) / steps.length));
  }
  function startSteps() {
    stopSteps();
    if (!steps.length) return;
    setStep(stepI < 0 ? 0 : stepI);
    if (!reduce) stepTimer = setInterval(() => setStep((stepI + 1) % steps.length), 2200);
  }
  function stopSteps() { clearInterval(stepTimer); stepTimer = 0; }
  steps.forEach((s, i) => {
    s.addEventListener('click', () => { setStep(i); startSteps(); });
    s.addEventListener('pointerenter', () => { stopSteps(); setStep(i); });
    s.addEventListener('pointerleave', () => { if ($('#p-growth') && !$('#p-growth').hidden) startSteps(); });
  });

  /* ---------- Gráficos: arco e barras crescem, números contam ---------- */
  function playCharts(box) {
    box.classList.remove('play');
    void box.offsetWidth;
    box.classList.add('play');
    $$('[data-count]', box).forEach((n, i) => {
      const end = Number(n.dataset.count), suf = n.dataset.suffix || '';
      if (reduce) { n.textContent = end + suf; return; }
      const t0 = performance.now() + i * 150, dur = 1500;
      const tick = (now) => {
        const p = Math.min(Math.max((now - t0) / dur, 0), 1), e = 1 - Math.pow(1 - p, 3);
        n.textContent = Math.round(end * e) + suf;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* ---------- Revelar ao entrar na tela (e desenhar os ícones) ---------- */
  $$('[data-reveal-group]').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
  const reveals = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((el) => io.observe(el));
  } else reveals.forEach((el) => el.classList.add('is-in'));

  /* ---------- Luz que segue o mouse dentro dos cards ---------- */
  $$('.card').forEach((c) => c.addEventListener('pointermove', (e) => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%');
    c.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%');
  }));

  /* ---------- Marquee: duplica o conteúdo para o laço ficar contínuo ---------- */
  $$('.marquee-track').forEach((t) => { [...t.children].forEach((n) => t.appendChild(n.cloneNode(true))); [...t.children].forEach((n) => t.appendChild(n.cloneNode(true))); });

  /* ---------- Menu: destaca a seção em que a pessoa está ---------- */
  const navLinks = $$('.nav > a');
  if ('IntersectionObserver' in window) {
    const map = { solucao: 0, servicos: 1 };
    const so = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      navLinks.forEach((a) => a.classList.remove('is-active'));
      const id = e.target.id;
      if (id in map) navLinks[map[id]].classList.add('is-active');
      if (id === 'metodo') { const g = tabGroups.find((x) => x.list.closest('#metodo')), sel = g && g.current(); const a = sel && $(`[data-go-tab="${sel.id.replace('tab-', '')}"]`); if (a) a.classList.add('is-active'); }
      if (id === 'cases') { const a = $('.nav-page'); if (a) a.classList.add('is-active'); }
    }), { rootMargin: '-45% 0px -50% 0px' });
    ['solucao', 'servicos', 'segmentos', 'metodo', 'cases', 'inicio', 'atuacao', 'contato'].forEach((id) => { const el = document.getElementById(id); if (el) so.observe(el); });
  }

  /* ---------- Simulador 4D (seção contato): 3 perguntas -> projeção ao vivo -> dados -> envia pelo
     Contact Form 7 do WordPress (form 5). Os números são médias de mercado (Meta/Google, Brasil), em faixa.
     O e-mail do site antigo só lê os campos dele, então segmento, objetivo, WhatsApp e projeção vão juntos no
     campo "empresa". Se o envio falhar, abre o e-mail já preenchido. ---------- */
  const form = $('#form-contato');
  if (form) {
    const sim = form.closest('.sim'), board = $('.sim-board', sim);
    const steps = $$('.sim-step', form), dots = $$('.sim-steps li', sim);
    const bar = $('.sim-bar i', form), count = $('.sim-count', form), back = $('[data-back]', form);
    const range = $('#sim-range'), valor = $('#sim-valor'), tag = $('#sim-tag'), note = $('#sim-note'), k3 = $('#sim-k3');
    const bars = $$('.sim-chart span', board);
    const SEG = { // nome, CPM (R$), custo por contato (R$)
      credito: ['Crédito e Corban', 22, 18], eventos: ['Eventos', 18, 14], hotelaria: ['Hotelaria e Turismo', 16, 22],
      saude: ['Saúde', 25, 25], varejo: ['Varejo e E-commerce', 15, 20], servicos: ['Serviços e B2B', 30, 45],
      educacao: ['Educação', 20, 16], outro: ['Outro', 20, 25] };
    const OBJ = { // nome, rótulo do 3º número, multiplicador do custo, CTR
      leads: ['Gerar contatos', 'Contatos gerados', 1, .012], vendas: ['Vender mais', 'Oportunidades de venda', 1.6, .011],
      marca: ['Ser lembrado', 'Interações qualificadas', .35, .008], evento: ['Lotar um evento', 'Inscrições', .9, .013] };
    const st = { segmento: '', objetivo: '', inv: +range.value, step: 1, livre: false };
    const brl = (n) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
    const curto = (n) => n >= 1e6 ? (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi'
      : n >= 1e4 ? Math.round(n / 1e3) + ' mil' : Math.round(n).toLocaleString('pt-BR');
    const faixa = (n) => curto(n * .8) + ' – ' + curto(n * 1.2);
    const calc = () => {
      const s = SEG[st.segmento] || SEG.outro, o = OBJ[st.objetivo] || OBJ.leads;
      const imp = st.inv / s[1] * 1000, alcance = imp / 2.2, cliques = imp * o[3], contatos = st.inv / (s[2] * o[2]);
      return { alcance, cliques, contatos, custo: st.inv / contatos };
    };
    const pinta = () => {
      const o = OBJ[st.objetivo] || OBJ.leads;
      k3.textContent = o[1];
      tag.textContent = [SEG[st.segmento] && SEG[st.segmento][0], OBJ[st.objetivo] && OBJ[st.objetivo][0], st.step >= 3 ? brl(st.inv) + '/mês' : ''].filter(Boolean).join(' · ') || 'escolha o segmento';
      if (!st.segmento) return;
      const r = calc();
      $('[data-k=alcance]', board).textContent = faixa(r.alcance);
      $('[data-k=cliques]', board).textContent = faixa(r.cliques);
      const c = $('[data-k=contatos]', board);
      c.textContent = st.livre ? faixa(r.contatos) : 'liberado no fim';
      c.classList.toggle('lock', !st.livre);
      const topo = Math.min(1, Math.log10(r.contatos + 1) / 3.2);
      bars.forEach((b, i) => { const ramp = .35 + .65 * (1 - Math.exp(-i / 3.2)); b.style.setProperty('--h', (12 + 88 * topo * ramp).toFixed(1) + '%'); });
      board.classList.add('vivo');
      if (st.livre) note.textContent = 'Custo médio por contato: ' + brl(r.custo * .8) + ' a ' + brl(r.custo * 1.2) + '. Estimativa com médias de mercado; o número real sai no diagnóstico da nossa equipe.';
    };
    const vai = (n) => {
      st.step = n;
      steps.forEach((f) => f.classList.toggle('on', +f.dataset.step === n));
      dots.forEach((d, i) => { d.classList.toggle('on', i < n); });
      bar.style.width = (n / 4 * 100) + '%';
      count.textContent = n + ' de 4';
      back.hidden = n === 1 || st.livre;
      pinta();
    };
    $$('.sim-opts', form).forEach((g) => g.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', g).forEach((x) => x.classList.toggle('sel', x === b));
      st[g.dataset.name] = b.dataset.v; pinta();
      setTimeout(() => vai(+g.closest('.sim-step').dataset.step + 1), 260);
    }));
    range.addEventListener('input', () => {
      st.inv = +range.value; valor.textContent = brl(st.inv) + (st.inv >= 20000 ? '+' : '');
      range.style.setProperty('--p', ((st.inv - 1000) / 19000 * 100) + '%'); pinta();
    });
    range.dispatchEvent(new Event('input'));
    $('[data-next]', form).addEventListener('click', () => vai(4));
    back.addEventListener('click', () => vai(Math.max(1, st.step - 1)));
    vai(1);

    const btn = $('button[type=submit]', form), btnTxt = btn.querySelector('span').textContent;
    const aviso = document.createElement('p');
    aviso.className = 'form-aviso'; aviso.setAttribute('role', 'status'); aviso.setAttribute('aria-live', 'polite');
    $('[data-step="4"]', form).appendChild(aviso);
    const status = (msg, ok) => { aviso.textContent = msg; aviso.dataset.ok = ok ? '1' : '0'; };
    const balde = (n) => n <= 2000 ? 'Até R$2.000,00' : n <= 4000 ? 'Até R$4.000,00' : n <= 6000 ? 'Até R$6.000,00' : n <= 8000 ? 'Até R$8.000,00' : 'Acima de R$8.000,00';
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(form), v = (k) => String(d.get(k) || '').trim();
      for (const k of ['nome', 'empresa', 'email']) {
        if (!v(k)) { $('[name=' + k + ']', form).focus(); status('Preencha nome, empresa e e-mail, por favor.', false); return; }
      }
      if (!/^\S+@\S+\.\S+$/.test(v('email'))) { $('[name=email]', form).focus(); status('Confira o e-mail, por favor.', false); return; }
      const r = calc(), o = OBJ[st.objetivo] || OBJ.leads;
      const extra = ['Segmento: ' + (SEG[st.segmento] || SEG.outro)[0], 'Objetivo: ' + o[0],
        'Investimento: ' + brl(st.inv) + '/mês', v('whats') && 'WhatsApp: ' + v('whats'),
        'Projeção: ' + faixa(r.contatos) + ' ' + o[1].toLowerCase()].filter(Boolean);
      const body = ['Nome: ' + v('nome'), 'Empresa: ' + v('empresa'), 'E-mail: ' + v('email')].concat(extra).join('\n');
      const porEmail = () => { location.href = 'mailto:contato@4dimensoes.com?subject=' + encodeURIComponent('Simulação pelo site') + '&body=' + encodeURIComponent(body); };
      const fd = new FormData();
      fd.append('_wpcf7', '5'); fd.append('_wpcf7_unit_tag', 'wpcf7-f5-o1'); fd.append('_wpcf7_locale', 'pt_BR');
      fd.append('your-name', v('nome')); fd.append('your-company', [v('empresa')].concat(extra).join(' | '));
      fd.append('email', v('email')); fd.append('select-13', balde(st.inv));
      btn.disabled = true; btn.querySelector('span').textContent = 'Enviando…'; status('', true);
      const libera = () => {
        st.livre = true; sim.classList.add('pronto'); vai(4);
        $('[data-step="4"] legend', form).textContent = 'Pronto, ' + v('nome').split(' ')[0] + '! Sua projeção foi liberada.';
        $('.sim-fields', form).hidden = true; btn.hidden = true;
        status('Nossa equipe recebeu sua simulação e vai falar com você para montar o plano real.', true);
        if (matchMedia('(max-width:980px)').matches) setTimeout(() => board.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300);
        (window.dataLayer = window.dataLayer || []).push({ event: 'form_contato_enviado', investimento: balde(st.inv), segmento: st.segmento, objetivo: st.objetivo });
      };
      try {
        const res = await fetch('/wp-json/contact-form-7/v1/contact-forms/5/feedback', { method: 'POST', body: fd });
        const j = await res.json();
        if (j.status === 'mail_sent') libera();
        else if (j.status === 'validation_failed') status('Confira os campos: ' + (j.invalid_fields || []).map((f) => f.message).join(' '), false);
        else { porEmail(); libera(); }
      } catch (err) { porEmail(); libera(); }
      btn.disabled = false; btn.querySelector('span').textContent = btnTxt;
    });
  }

  /* ---------- Progresso do hero, lido pelo cubo ---------- */
  const hero = $('.hero');
  window.__hero = 0;
  addEventListener('scroll', () => { if (hero) window.__hero = Math.min(Math.max(scrollY / hero.offsetHeight, 0), 1); }, { passive: true });

  if (!window.gsap || reduce) { root.classList.add('no-anim'); return; }

  /* ---------- Scroll suave ---------- */
  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.11 });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const t = $(a.getAttribute('href'));
      if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: -90 }); }
    }));
  }

  /* ---------- Abertura com contador ---------- */
  let introDelay = 0;
  const loader = $('.loader');
  if (loader) {
    const num = $('.loader-num', loader), o = { v: 0 };
    introDelay = 1.05;
    gsap.timeline()
      .to(o, { v: 100, duration: 1, ease: 'power2.inOut', onUpdate: () => { num.textContent = String(Math.round(o.v)).padStart(2, '0'); } })
      .to(loader, { yPercent: -100, duration: 0.8, ease: 'power4.inOut', onComplete: () => { loader.style.display = 'none'; } }, '>-0.05');
  }
  if (hero) gsap.from('.hero-grid > div:first-child > *', { y: 28, autoAlpha: 0, duration: 0.9, stagger: 0.09, ease: 'power3.out', delay: introDelay + 0.1 });
  if (hero) gsap.from('.hero-stage', { autoAlpha: 0, scale: 0.88, duration: 1.3, ease: 'power3.out', delay: introDelay });

  /* ---------- Cursor próprio ---------- */
  if (matchMedia('(pointer:fine)').matches) {
    const c = document.createElement('div');
    c.className = 'cursor';
    document.body.appendChild(c);
    const xTo = gsap.quickTo(c, 'x', { duration: 0.35, ease: 'power3' }), yTo = gsap.quickTo(c, 'y', { duration: 0.35, ease: 'power3' });
    addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); c.classList.add('on'); });
    document.addEventListener('pointerleave', () => c.classList.remove('on'));
    $$('a, button, .card, .mini, .chip, [data-city], .logos li, .partner, .post').forEach((el) => {
      el.addEventListener('pointerenter', () => c.classList.add('big'));
      el.addEventListener('pointerleave', () => c.classList.remove('big'));
    });

    // Botões magnéticos
    $$('.btn').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.18, y: (e.clientY - r.top - r.height / 2) * 0.25, duration: 0.4, ease: 'power3.out' });
      });
      b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1,0.5)' }));
    });
  }
})();
