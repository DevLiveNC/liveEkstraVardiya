import assert from "node:assert/strict";
import { test } from "node:test";
import { landingView, landingStatus, selectLandingJobs } from "../public/concorde-demo/landing-view.js";

const jobs = [
  { id: 1, role: 0, slot: 0, seats: 4 },
  { id: 2, role: 1, slot: 1, seats: 2 },
  { id: 3, role: 1, slot: 2, seats: 3 },
];
const roles = ["Banket servis görevlisi", "Mutfak destek görevlisi", "Kat hizmetleri görevlisi", "Etkinlik kurulum görevlisi"];
const slots = ["Örnek gün 1", "Örnek gün 2", "Örnek gün 3"];
const rates = [135,140,130,145];
const escape = (raw) => String(raw ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const params = {jobs, filtering:"", filterRole:"", filterSlot:"", sortOrder:"shift", flow:"candidate", flowStep:0, roles, slots, rates, lira:new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY"}), paths:{candidate:"/concorde-demo/aday/",manager:"/concorde-demo/yonetim/"}, escape, notice:""};

test("overview and role totals derive from the complete synthetic listing pool", () => {
  const view = landingView({...params, filtering:"mutfak"});
  assert.match(view, /Açık örnek ilan<\/dt><dd>3<\/dd>/);
  assert.match(view, /İlanlarda belirtilen kontenjan<\/dt><dd>9<\/dd>/);
  assert.match(view, /İlanı bulunan iş alanı<\/dt><dd>2 \/ 4<\/dd>/);
  assert.match(view, /1 örnek ilan/);
  assert.match(view, /2 örnek ilan/);
  assert.match(view, /Şu an örnek ilan yok/);
  assert.match(view, /<strong>2<\/strong> açık örnek vardiya/);
});
test("Turkish case, shift and category filters sort without changing source jobs", () => {
  const result = selectLandingJobs(jobs,{query:"MUTFAK BAFRA",role:"1",slot:"",order:"seats",roles,slots,rates});
  assert.deepEqual(result.list.map(j=>j.id),[3,2]);
  assert.deepEqual(jobs.map(j=>j.id),[1,2,3]);
  assert.deepEqual(result.counts,[0,2,0,0]);
  assert.equal(selectLandingJobs(jobs,{query:"mutfak",role:"1",slot:"0",order:"shift",roles,slots,rates}).list.length,0);
});
test("each visible listing links to the requested synthetic candidate job and empty state can reset", () => {
  const view = landingView({...params,filterRole:"1"});
  assert.match(view, /href="\/concorde-demo\/aday\/#ilan-2" data-route="candidate" data-wanted="2"/);
  assert.match(view, /href="\/concorde-demo\/aday\/#ilan-3" data-route="candidate" data-wanted="3"/);
  assert.doesNotMatch(view,/data-wanted="1"/);
  const none = landingView({...params,filtering:"<script>alert(1)</script>"});
  assert.doesNotMatch(none,/<script>alert/);
  assert.match(none,/Eşleşen örnek ilan yok/);
  assert.match(none,/data-action="clearFilters"/);
});
test("walkthrough step indicator is consistent with displayed role stage", () => {
  const view = landingView({...params,flow:"manager",flowStep:1});
  assert.match(view,/Tesis operasyonu <span>·<\/span> Adım 02 \/ 03/);
  assert.equal((view.match(/class="is-filled"/g) ?? []).length,2);
  assert.match(view,/href="\/concorde-demo\/yonetim\/" data-route="manager">Tesis paneline git/);
});

test("loading, offline and service error are distinguishable without invented listings", () => {
  const loading = landingStatus({loading:true,offline:false,notice:""});
  const offline = landingStatus({loading:false,offline:true,notice:""});
  const error = landingStatus({loading:false,offline:false,notice:""});
  assert.match(loading,/aria-busy="true"/);
  assert.match(loading,/İlanlar hazırlanıyor/);
  assert.doesNotMatch(loading,/data-action="retry"/);
  assert.match(offline,/İnternet bağlantısı bulunamadı/);
  assert.match(error,/Demo yüklenemedi/);
  assert.match(error,/data-action="retry"/);
  assert.doesNotMatch(error,/data-wanted=/);
});

test("no listings, selected empty shift, and four editable role choices are rendered truthfully", () => {
  const filtered = landingView({...params,jobs:[],filterSlot:"2"});
  assert.match(filtered,/<option value="2" selected>/);
  assert.match(filtered,/Açık örnek ilan<\/dt><dd>0<\/dd>/);
  assert.match(filtered,/Bu örnek odada şu an açık ilan yok/);
  assert.equal((filtered.match(/class="ls-rebuild-category"/g) ?? []).length,4);
  assert.doesNotMatch(filtered,/data-wanted=/);
});
