---
title: FAQ
lang: nl
translationKey: faq
---

<div class="faq-list">

<details>
<summary>Welke diensten biedt u?</summary>
<p>Ik bied animaties, geluidsontwerp, creatieve ideeën en positieve samenwerking. Combinatie mogelijk</p>
</details>

<details>
<summary>In welke programma's bewerkt u video's?</summary>
<p>Voor animaties - After Effects, voor gefilmd content - Premiere Pro/Davinci Resolve, voor het nabewerken van foto's - Photoshop.</p>
</details>

<details>
<summary>Coming soon</summary>
<p>Afhankelijk hoe vaak de vraag wordt gesteld.</p>
</details>

</div>

<p class="section-label">Contact</p>

<form id="contact-form" class="contact-form" action="https://api.web3forms.com/submit" method="POST">
  <input type="hidden" name="access_key" value="a7b1eb55-f110-4546-a107-ec609c905633" />
  <input type="hidden" name="redirect" value="https://borisatcms.com/portfolio/bedankt" />
  <input type="hidden" name="subject" value="Nieuwe contactaanvraag" />
  <input type="text" name="name" placeholder="Naam" />
  <input type="email" name="email" placeholder="E-mail*" required />
  <input type="tel" name="phone" placeholder="Telefoonnummer" />
  <textarea name="message" placeholder="Waar kunnen we je mee helpen?*" rows="5" required></textarea>
  <label class="contact-form-checkbox">
    <input type="checkbox" name="privacy" required />
    <span>Ik ga akkoord met de <a href="/portfolio/privacyverklaring">privacyverklaring</a></span>
  </label>
  <button type="submit">Verzend</button>
</form>

<style>
.contact-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  max-width: 32rem;
  margin: 1.5rem auto 0 auto;
  text-align: left;
}
.contact-form input[type="text"],
.contact-form input[type="email"],
.contact-form input[type="tel"],
.contact-form textarea {
  font-family: var(--bodyFont);
  font-size: 1rem;
  color: var(--darkgray);
  background: transparent;
  border: 1px solid var(--lightgray);
  border-radius: 0.5rem;
  padding: 0.7rem 0.9rem;
  resize: vertical;
}
.contact-form input::placeholder,
.contact-form textarea::placeholder {
  color: var(--gray);
}
.contact-form-checkbox {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: var(--gray);
}
@media (max-width: 800px) {
  .contact-form-checkbox {
    margin-left: 16px;
  }
}
/* Privacy checkbox: bigger, coloured border so it stands out. Also undoes
   base.scss's negative left margin (meant for to-do lists), which pulled
   it against the screen edge on mobile. */
.contact-form-checkbox input[type="checkbox"] {
  flex: 0 0 auto;
  width: 1.1rem;
  height: 1.1rem;
  margin: 0.1rem 0 0 0;
  opacity: 0.8;
  transform: none;
  border: 2px solid var(--secondary);
  border-radius: 5px;
  background-color: transparent;
  cursor: pointer;
  transition: background-color 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}
.contact-form-checkbox input[type="checkbox"]:hover,
.contact-form-checkbox input[type="checkbox"]:focus-visible {
  box-shadow: 0 0 0 4px var(--highlight);
  outline: none;
  opacity: 1;
}
.contact-form-checkbox input[type="checkbox"]:checked {
  background-color: var(--secondary);
}
.contact-form-checkbox input[type="checkbox"]:checked::after {
  left: 50%;
  top: 45%;
  width: 5px;
  height: 9px;
  border-width: 0 2px 2px 0;
  transform: translate(-50%, -50%) rotate(45deg);
}
.contact-form button {
  align-self: flex-start;
  font-family: var(--bodyFont);
  font-weight: 600;
  color: #fff;
  background: var(--tertiary);
  border: none;
  border-radius: 999px;
  padding: 0.6rem 1.6rem;
  cursor: pointer;
}
</style>
