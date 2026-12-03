export type TraitKey = 'agility' | 'strength' | 'finesse' | 'instinct' | 'presence' | 'knowledge'
export const TRAITS: TraitKey[] = ['agility', 'strength', 'finesse', 'instinct', 'presence', 'knowledge']

export interface User { id: string; email: string; display_name: string; must_change_password?: boolean; admin?: boolean
  /** versione dell'informativa privacy di cui ha preso visione (vuota per chi si è registrato prima) */
  privacy_version?: string | null
  /** Ultima versione del giro di benvenuto vista; joined = quando si è iscritto. */
  tour_seen?: number; joined?: string }
export interface AppInvite { code: string; note: string; created_at: string; used_email: string | null; used_at: string | null }
export interface AdminUser { id: string; display_name: string; email: string; last_sign_in_at: string | null }

export interface Campaign {
  id: string
  name: string
  description: string
  gm_id: string
  invite_code: string
  fear: number
  created_at: string
  /** Campagna nascosta che raccoglie le schede personali (fuori da ogni campagna). */
  solo?: boolean
  /** Schede extra spente dal master per questa campagna (mappa, galleria, musica…). */
  hidden_tabs?: string[]
  /** Logo caricato dal master; senza, si usa lo stemma generato dal nome. */
  logo_url?: string | null
  /** Archiviata dal master: resta visibile ma fuori dalle campagne attive. */
  archived_at?: string | null
  /** atmosfera grafica scelta dal master (Daggerheart) */
  theme?: string
  /** Gioco della campagna (di base Daggerheart). */
  game?: 'daggerheart' | 'wildsea' | 'totem' | 'kob'
  /** Oneshot: il master prepara i personaggi e li assegna ai giocatori. */
  oneshot?: boolean
}
export interface CampaignWithRole extends Campaign { role: 'gm' | 'player' }

export interface Member { campaign_id: string; user_id: string; role: 'gm' | 'player'; display_name: string }

export interface Experience { name: string; bonus: number }

export type HomebrewKind = 'weapon' | 'armor' | 'ability' | 'item'
export interface HomebrewMods { evasion?: number; armor?: number; thresholds?: number; traits?: Partial<Record<TraitKey, number>> }
/** Contenuto homebrew creato dal master, salvato dentro la scheda del PG a cui è assegnato. */
/** Modo d'uso alternativo di un'arma homebrew, con il suo eventuale costo. */
export interface HbMode {
  name: string
  trait?: TraitKey
  range?: 'Melee' | 'Very Close' | 'Close' | 'Far' | 'Very Far'
  dice?: string
  damageType?: 'phy' | 'mag'
  /** Danni in più rispetto al dado (es. "1d6"). */
  extra?: string
  stress?: number
  hope?: number
}

/** Abilità di un elemento homebrew, giocabile come le carte. */
export interface HbAbility {
  id: string
  name: string
  text: string
  hope?: number
  stress?: number
  /** Bonus al prossimo tiro: attacco, danno (es. "1d6", "3"), vantaggio. */
  bonusRoll?: number
  bonusDmg?: string
  adv?: boolean
  /** Dadi da tirare (es. riduzione del danno). */
  dice?: string
  per?: 'rest' | 'longRest'
}

export interface Homebrew {
  id: string
  kind: HomebrewKind
  name: string
  text: string
  // arma
  trait?: TraitKey
  range?: 'Melee' | 'Very Close' | 'Close' | 'Far' | 'Very Far'
  dice?: string            // es. "d8+2"
  damageType?: 'phy' | 'mag'
  burden?: 'One-Handed' | 'Two-Handed'
  category?: 'primary' | 'secondary'
  /** Vecchio formato del secondo modo d'uso (si legge ancora, si salva in `modes`). */
  alt?: HbMode
  /** Altri modi d'uso dell'arma (fino a 2, oltre al principale): i campi vuoti valgono come il principale. */
  modes?: HbMode[]
  // armatura
  thresholds?: [number, number]
  score?: number
  // capacità e oggetti
  mods?: HomebrewMods
  uses?: number            // caselle d'uso (0 = nessuna)
  used?: number
  quantity?: number
  /** Abilità separate, ognuna con i suoi pulsanti. */
  abilities?: HbAbility[]
  /** Id dell'elemento del compendio del master da cui è stato assegnato. */
  from?: string
}

export type SubclassTier = 'foundation' | 'specialization' | 'mastery'

export interface SheetData {
  pronouns: string
  class_id: string
  subclass_id: string
  subclass_tier: SubclassTier
  ancestry_id: string
  /** Retaggio misto: [retaggio della prima capacità, retaggio della seconda] */
  mixed?: [string, string]
  community_id: string
  traits: Record<TraitKey, number>
  marked_traits: TraitKey[]
  evasion_bonus: number
  threshold_bonus: number
  proficiency: number
  experiences: Experience[]
  primary_weapon_id: string
  secondary_weapon_id: string
  armor_id: string
  inventory_weapon_ids: string[]
  inventory: string
  gold: { handfuls: number; bags: number; chests: number }
  loadout: string[]
  vault: string[]
  conditions: string[]
  description: string
  background: string
  connections: string
  notes: string
  accent: string
  /** secondo colore facoltativo del PG */
  accent2?: string
  advancements: { level: number; picks: string[] }[]
  /** Com'era la scheda prima dell'ultimo passaggio di livello, per poterlo annullare. */
  level_undo?: { level: number; hp_max: number; stress_max: number; data: Omit<SheetData, 'level_undo'> }
  homebrew?: Homebrew[]
  /** URL pubblico del ritratto del PG (Supabase Storage) */
  portrait_url?: string
  /** Caselle Speranza (6 di base, alcuni retaggi ne danno di più) */
  hope_max?: number
  multiclass?: { class_id: string; domain: string; subclass_id: string }
  /** Stato delle carte dominio giocabili: gettoni e usi «una volta per riposo». */
  card_state?: Record<string, { tokens?: number; used?: string[] }>
  /** Forma Bestiale attiva del Druido. */
  beastform?: BeastState
}

export interface Draft {
  campaign_id: string
  game: string
  name: string
  state: unknown
  updated_at: string
  expires_at: string
  /** nome della campagna e se sono le schede personali */
  campaign_name?: string
  solo?: boolean
}

export interface Character {
  id: string
  campaign_id: string
  owner_id: string
  name: string
  level: number
  hp_max: number
  hp_marked: number
  stress_max: number
  stress_marked: number
  hope: number
  armor_max: number
  armor_marked: number
  data: SheetData
  created_at?: string
  updated_at?: string
}

export type Outcome = 'hope' | 'fear' | 'crit'
export interface Roll {
  id: string
  campaign_id: string
  character_id: string | null
  user_id: string
  roller_name: string
  label: string
  hope_die: number
  fear_die: number
  adv_die: number
  modifier: number
  total: number
  /** null per i tiri di danno e i dadi liberi */
  outcome: Outcome | null
  kind?: RollKind
  dice?: { groups: { sides: number; n: number; rolls: number[] }[]; bonus: number; crit_bonus: number } | null
  damage_type?: 'phy' | 'mag' | null
  crit?: boolean
  /** tiro di reazione: niente Speranza né Paura */
  reaction?: boolean
  /** Tiro Combinato: i due tiri condividono group_id; pending finché non si sceglie */
  group_id?: string | null
  pending?: boolean
  effects?: { hope?: Record<string, number>; stress?: Record<string, number>; fear?: number } | null
  /** true se il giocatore ha inserito il risultato di dadi fisici */
  manual?: boolean
  hope_gain?: number | null
  stress_cleared?: number | null
  fear_gain?: number | null
  created_at: string
}

export interface AdversaryFeature {
  name: string
  name_en?: string
  kind: 'passive' | 'action' | 'reaction'
  text: string
  fear?: number
  stress?: number
  /** Bonus che la capacità dà al prossimo tiro (scritto a mano per gli homebrew). */
  bonus_roll?: number
  bonus_dmg?: string
}
/** Scheda di un avversario (dal manuale o creata dal master). */
export interface Adversary {
  id: string
  tier: number
  type: string
  type_it: string
  horde?: number
  name: string
  name_en?: string
  desc: string
  motives: string
  difficulty: number
  thresholds: [number, number] | null
  hp: number
  stress: number
  atk: number | string
  weapon: string
  range: string
  damage: string
  damage_type: 'phy' | 'mag' | string
  experience: string
  features: AdversaryFeature[]
  custom?: boolean
}
export interface EncounterUnit {
  uid: string
  adv: string
  name: string
  hp: number
  stress: number
  defeated: boolean
  note?: string
}
/** Ambiente aggiunto a uno scontro: del manuale (env) o creato dal master (custom). */
export interface EncounterEnv { uid: string; env?: string; custom?: { name: string; text: string } }
/** Voce di bottino: del manuale (loot) o creata dal master (custom); `given` è il PG che l'ha ricevuta. */
export interface EncounterLoot { uid: string; loot?: string; custom?: { name: string; text: string; kind: 'item' | 'consumable' | 'gold' }; qty: number; given?: string }
export type EncounterStage = 'pronto' | 'in_corso' | 'concluso'
export interface Encounter {
  id: string
  campaign_id: string
  name: string
  units: EncounterUnit[]
  environments?: EncounterEnv[]
  loot?: EncounterLoot[]
  notes?: string
  active: boolean
  /** pronto (preparato), in corso, concluso */
  stage?: EncounterStage
  /** Paura a cui portare il contatore quando si avvia */
  start_fear?: number | null
  created_at: string
  updated_at: string
}

/** Nemico come lo vedono i giocatori: 0 Illeso, 1 Ferito, 2 Malconcio, 3 Allo stremo, 4 Abbattuto. */
export interface FoeView { uid: string; name: string; state: 0 | 1 | 2 | 3 | 4 }
/** Scontro in corso visto dai giocatori (encounter_id null = nessuno scontro in corso). */
export interface EncounterView { encounter_id: string | null; name: string; foes: FoeView[]; updated_at?: string }

export interface Countdown {
  id: string
  campaign_id: string
  name: string
  note: string
  max: number
  value: number
  /** progress = avanzamento dei PG, consequence = minaccia */
  kind: 'progress' | 'consequence'
  visible: boolean
  auto_tick: boolean
  loop: boolean
  sort: number
  created_at: string
  updated_at: string
}
export type CountdownInput = Partial<Pick<Countdown, 'id' | 'name' | 'note' | 'max' | 'value' | 'kind' | 'visible' | 'auto_tick' | 'loop' | 'sort'>>

export interface TagTeam {
  id: string
  campaign_id: string
  initiator_char: string
  initiator_user: string
  partner_char: string | null
  partner_user: string | null
  difficulty: number | null
  status: 'open' | 'joined' | 'resolved' | 'cancelled'
  chosen_roll: string | null
  success: boolean | null
  created_at: string
  updated_at: string
}

export type RollKind = 'duality' | 'damage' | 'dice' | 'pool' | 'coin' | 'kob'
export interface DiceRequest {
  label: string
  groups: { n: number; sides: number }[]
  bonus: number
  kind: 'damage' | 'dice'
  type?: 'phy' | 'mag'
  crit?: boolean
  /** dadi fisici: somma dei dadi letta sul tavolo */
  manualSum?: number
  /** danni di un Tiro Combinato */
  groupId?: string
}

export interface RollRequest {
  modifier: number; label: string; advantage: -1 | 0 | 1
  reaction?: boolean
  /** dadi fisici: valori letti dal tavolo */
  manual?: { hope: number; fear: number; adv?: number }
}

export interface Recap {
  id: string
  campaign_id: string
  number: number | null
  title: string
  played_on: string | null
  body: string
  author_id: string
  created_at: string
  updated_at: string
}

export type MediaKind = 'image' | 'audio'
export interface Media {
  id: string
  campaign_id: string
  kind: MediaKind
  title: string
  album: string
  /** file caricato su Supabase Storage */
  url: string | null
  /** file su Google Drive (condiviso con "chiunque abbia il link") */
  drive_id: string | null
  sort: number
  created_by: string
  created_at: string
}
export type NewMedia = Pick<Media, 'kind' | 'title' | 'album'> & Partial<Pick<Media, 'url' | 'drive_id' | 'sort'>>

export interface RealtimeHandlers {
  onCharacter?: (c: Character) => void
  onCharacterDelete?: (id: string) => void
  onCampaign?: (c: Campaign) => void
  onRoll?: (r: Roll) => void
  onRollDelete?: (id: string) => void
  onRollUpdate?: (r: Roll) => void
  onMembers?: () => void
  onTag?: (t: TagTeam) => void
  onCountdowns?: () => void
  onRecaps?: () => void
  onMedia?: () => void
  onShip?: (data: Record<string, unknown>) => void
  onTableState?: (data: Record<string, unknown>) => void
  onHandouts?: () => void
  onSessions?: () => void
  onKob?: () => void
  onMaps?: () => void
  onMapToken?: (t: MapToken) => void
  onMapTokenDelete?: (id: string) => void
  onFoes?: (v: EncounterView) => void
}

/** Mappa condivisa: una sola è "in tavola" (active) per campagna. */
export interface GameMap {
  id: string; campaign_id: string; title: string; image_url: string; active: boolean; locked: boolean; created_at: string
  /** Nebbia: griglia fog_cols × fog_rows di bit (1 = svelato) in esadecimale; fog_auto = raggio della visione dei PG in celle (0 = spenta). */
  fog_on: boolean; fog: string | null; fog_cols: number; fog_rows: number; fog_auto: number
  /** Muri: griglia wall_cols × wall_rows di bit (1 = muro) in esadecimale. */
  walls?: string | null; wall_cols?: number; wall_rows?: number
  /** Stanze alla risoluzione della nebbia (un byte per cella) e se entrarci le svela tutte. */
  rooms?: string | null; room_reveal?: boolean; rooms_manual?: boolean
  /** penombra sulle zone esplorate dove ora non c'è nessuno */
  dim_explored?: boolean
}
/** Segnalino sulla mappa: x/y da 0 a 1 rispetto all'immagine; character_id = PG del giocatore che lo muove. */
export interface MapToken { id: string; map_id: string; campaign_id: string; character_id: string | null; label: string; color: string; image_url: string | null; x: number; y: number; size: number; updated_at?: string }
export type NewMapToken = Omit<MapToken, 'id' | 'map_id' | 'campaign_id' | 'updated_at'>
/** Canale in diretta per vedere i segnalini scivolare mentre qualcuno li trascina. */
export interface MapLive { send(id: string, x: number, y: number): void; sendFog(mapId: string, hex: string): void; close(): void }
export interface MapLiveHandlers { onMove(id: string, x: number, y: number): void; onFog?(mapId: string, hex: string): void }

/** Un dispositivo su cui arrivano le notifiche. */
export interface PushDevice { id: string; kind: 'web' | 'fcm'; label: string; endpoint: string; created_at: string; last_ok: string | null }

/** Quello che vede lo schermo esterno (pagina senza accesso, aperta con il codice). */
export interface ScreenState { campaign_id: string; campaign_name: string; game: string; map: GameMap | null; tokens: MapToken[] }

/** Materiale mandato dal master: recipients vuoto = tutto il tavolo; sent_at null = bozza. */
export interface Handout { id: string; campaign_id: string; title: string; body: string; image_url: string | null; recipients: string[]; revealed: boolean; sent_at: string | null; created_at: string; updated_at: string }
/** Notifica della campanella (le scrive il database quando succede qualcosa). */
export interface AppNotification { id: string; campaign_id: string | null; kind: string; title: string; body: string; link: string; created_at: string; read_at: string | null }
export type SessionVote = 'si' | 'forse' | 'no'
/** Una data proposta (o confermata) per la prossima sessione, con chi ci sarà. */
export interface GameSession { id: string; campaign_id: string; starts_at: string; confirmed: boolean; note: string; proposed_by?: string | null; votes: { user_id: string; vote: SessionVote }[] }
/** Sessione confermata in arrivo, per la home e per i promemoria sul telefono. */
export interface UpcomingSession { id: string; campaign_id: string; starts_at: string; campaign_name: string; game: string }
/** Riflettore di Daggerheart: id = id del PG, 'gm' = il master, null = nessuno. */
export interface Spotlight { id: string | null; at?: string; by?: string; counts?: Record<string, number> }
export type GmNoteKind = 'sessione' | 'png' | 'luogo' | 'trama' | 'nota'
export type PlayerNoteKind = 'nota' | 'persona' | 'luogo' | 'indizio' | 'obiettivo'
/** Appunto di un giocatore: privato, oppure condiviso con tutto il tavolo. */
export interface PlayerNote { id: string; campaign_id: string; user_id: string; kind: PlayerNoteKind; title: string; body: string; shared: boolean; created_at: string; updated_at: string }
export interface GmNote { id: string; campaign_id: string; kind: GmNoteKind; title: string; body: string; pinned: boolean; created_at: string; updated_at: string }

export interface DemoStatus { open: boolean; epoch: number }

export interface Backend {
  mode: 'supabase' | 'demo'
  getUser(): Promise<User | null>
  onAuthChange(cb: (u: User | null) => void): () => void
  /** Registrazione: serve un codice invito all'app generato dall'amministratore. */
  signUp(email: string, password: string, displayName: string, invite: string): Promise<{ needsConfirm: boolean }>
  listAppInvites(): Promise<AppInvite[]>
  createAppInvite(note: string): Promise<AppInvite>
  deleteAppInvite(code: string): Promise<void>
  /** Pagina demo ad accesso libero: stato e (solo admin) apertura/chiusura/azzeramento. */
  demoStatus(): Promise<DemoStatus>
  setDemo(open: boolean, reset?: boolean): Promise<DemoStatus>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  /** Cambia la password dell'utente collegato. */
  changePassword(password: string): Promise<void>
  /** Email con il link per scegliere una nuova password (serve un server di posta configurato in Supabase). */
  requestPasswordReset(email: string): Promise<void>
  updateDisplayName(name: string): Promise<void>
  /** Presa visione dell'informativa privacy (versione corrente). */
  setTourSeen(version: number): Promise<void>
  /** Notifiche sui dispositivi (web push e app Android). */
  pushPublicKey(): Promise<string | null>
  savePushSubscription(kind: 'web' | 'fcm', endpoint: string, p256dh?: string, auth?: string, label?: string): Promise<void>
  deletePushSubscription(endpoint: string): Promise<void>
  /** I miei dispositivi registrati per le notifiche. */
  listPushDevices(): Promise<PushDevice[]>
  getPushOff(): Promise<string[]>
  setPushOff(kinds: string[]): Promise<void>
  testPush(delay?: number): Promise<{ sent: number; devices: number }>
  acceptPrivacy(version: string): Promise<void>
  /** Tutti i dati dell'utente in un oggetto, da scaricare come JSON. */
  exportMyData(): Promise<unknown>
  /** Cancella l'account e i dati; le campagne con altri giocatori passano a un giocatore. */
  deleteMyAccount(): Promise<void>
  adminListUsers(): Promise<AdminUser[]>
  /** Genera una password temporanea per un altro utente (solo amministratore). */
  adminResetPassword(userId: string): Promise<string>

  listMyCampaigns(): Promise<CampaignWithRole[]>
  createCampaign(name: string, description: string, game?: 'daggerheart' | 'wildsea' | 'totem' | 'kob', oneshot?: boolean): Promise<Campaign>
  joinCampaign(code: string): Promise<Campaign>
  /** Contenitore delle schede personali dell'utente (lo crea al primo uso). */
  soloCampaign(game?: 'daggerheart' | 'wildsea' | 'totem' | 'kob'): Promise<Campaign>
  getCampaign(id: string): Promise<Campaign>
  updateCampaign(id: string, patch: Partial<Pick<Campaign, 'name' | 'description' | 'fear' | 'logo_url' | 'archived_at' | 'theme'>>): Promise<void>
  /** Il giocatore lascia la campagna (i suoi personaggi restano al master). */
  /** Lascia la campagna: i PG tornano tra le schede personali (ne restituisce quanti), al master resta una copia come PNG. */
  leaveCampaign(id: string): Promise<number>
  /** Il master toglie un giocatore: le sue schede restano al master come PNG. */
  removeMember(campaignId: string, userId: string): Promise<number>
  /** Porta una scheda personale in una campagna di cui si fa parte. */
  moveCharacter(characterId: string, campaignId: string): Promise<Character>
  /** Il master dà un PG a un giocatore (null = lo riprende). */
  assignCharacter(characterId: string, userId: string | null): Promise<Character>

  /** Bozze della creazione del personaggio (si cancellano da sole dopo 7 giorni). */
  listDrafts(): Promise<Draft[]>
  getDraft(campaignId: string): Promise<Draft | null>
  saveDraft(campaignId: string, game: string, name: string, state: unknown): Promise<void>
  deleteDraft(campaignId: string): Promise<void>
  deleteCampaign(id: string): Promise<void>
  listMembers(campaignId: string): Promise<Member[]>

  listCharacters(campaignId: string): Promise<Character[]>
  getCharacter(id: string): Promise<Character>
  createCharacter(c: Omit<Character, 'id' | 'owner_id'>): Promise<Character>
  updateCharacter(id: string, patch: Partial<Omit<Character, 'id' | 'campaign_id' | 'owner_id'>>): Promise<Character>
  deleteCharacter(id: string): Promise<void>

  uploadPortrait(campaignId: string, characterId: string, image: Blob): Promise<string>
  deletePortrait(url: string): Promise<void>
  roll(campaignId: string, characterId: string | null, req: RollRequest): Promise<Roll>
  rollDice(campaignId: string, characterId: string | null, req: DiceRequest): Promise<Roll>
  /** Wildsea: riserva di d6, si tiene il più alto dopo la riduzione. */
  rollPool(campaignId: string, characterId: string | null, req: { label: string; dice: number; cut: number; type: string }): Promise<Roll>
  /** Totem: Moneta del Destino, lato fatale scelto prima del lancio. */
  rollCoin(campaignId: string, characterId: string | null, req: { label: string; fatal: 'testa' | 'croce' }): Promise<Roll>
  /** Kids on Brooms: prova con dado di caratteristica, magia, bonus e Segnalini Avversità (scalati e guadagnati sulla scheda). */
  rollKob(campaignId: string, characterId: string | null, req: KobRollReq): Promise<Roll>
  listKobEntries(campaignId: string): Promise<KobEntryRow[]>
  addKobEntry(campaignId: string, e: { kind: string; slot?: string; text?: string; data?: Record<string, unknown>; anonymous?: boolean }): Promise<KobEntryRow>
  updateKobEntry(id: string, p: { text?: string; data?: Record<string, unknown> }): Promise<void>
  deleteKobEntry(id: string): Promise<void>
  /** Stato condiviso del tavolo (Tavoletta degli Spiriti): lo leggono tutti, lo scrive il master. */
  getTableState(campaignId: string): Promise<Record<string, unknown> | null>
  saveTableState(campaignId: string, data: Record<string, unknown>): Promise<void>
  getShip(campaignId: string): Promise<Record<string, unknown> | null>
  saveShip(campaignId: string, data: Record<string, unknown>): Promise<void>
  /** Strumenti della Lucciola (solo master). */
  getWsGm(campaignId: string): Promise<Record<string, unknown> | null>
  saveWsGm(campaignId: string, data: Record<string, unknown>): Promise<void>
  /** Testi dei manuali (privati): per gioco e tipo. */
  listGameContent(game: string, kind?: string): Promise<{ kind: string; id: string; data: any }[]>
  /** Appunti del master (solo master). */
  listGmNotes(campaignId: string): Promise<GmNote[]>
  saveGmNote(campaignId: string, n: Partial<Pick<GmNote, 'id' | 'kind' | 'title' | 'body' | 'pinned'>>): Promise<GmNote>
  deleteGmNote(id: string): Promise<void>
  /** Date proposte e confermate da poco a venire (le passate da più di 6 ore restano fuori). */
  listSessions(campaignId: string): Promise<GameSession[]>
  proposeSession(campaignId: string, startsAt: string): Promise<void>
  /** Conferma una data: le altre proposte della campagna spariscono. */
  /** Crea una sessione già fissata (senza passare dalla proposta). */
  fixSession(campaignId: string, startsAt: string): Promise<void>
  confirmSession(s: GameSession): Promise<void>
  deleteSession(id: string): Promise<void>
  /** Restituisce true se con questo voto la data si è fissata da sola (ci sono tutti). */
  voteSession(id: string, vote: SessionVote | null): Promise<boolean | void>
  listUpcomingSessions(): Promise<UpcomingSession[]>
  /** Indirizzo del mio calendario da collegare (null se non disponibile, per esempio nella demo). */
  calendarUrl(regenerate?: boolean): Promise<string | null>
  /** Collegamento a Google Calendar (un calendario "GdR Companion" nel proprio account). */
  googleStatus(): Promise<{ configured: boolean; linked: boolean; email: string | null }>
  googleConnectUrl(): Promise<string>
  googleUnlink(): Promise<void>
  /** Riallinea i calendari Google dei membri di una campagna (o il mio, senza campagna). */
  googleSync(campaignId?: string): Promise<void>
  listNotifications(): Promise<AppNotification[]>
  /** Segna come lette (tutte, se non passo gli id). */
  readNotifications(ids?: string[]): Promise<void>
  clearNotifications(): Promise<void>
  /** Avvisa quando arriva o cambia una mia notifica. */
  onNotifications(cb: () => void): () => void
  listHandouts(campaignId: string): Promise<Handout[]>
  saveHandout(campaignId: string, h: Partial<Pick<Handout, 'id' | 'title' | 'body' | 'image_url' | 'recipients' | 'revealed' | 'sent_at'>>): Promise<Handout>
  deleteHandout(h: Handout): Promise<void>
  setSpotlight(campaignId: string, target: string | null, reset?: boolean): Promise<Spotlight>
  /** I miei appunti e quelli che gli altri hanno condiviso con il tavolo. */
  listPlayerNotes(campaignId: string): Promise<PlayerNote[]>
  savePlayerNote(campaignId: string, n: Partial<Pick<PlayerNote, 'id' | 'kind' | 'title' | 'body' | 'shared'>>): Promise<PlayerNote>
  deletePlayerNote(id: string): Promise<void>
  listEncounters(campaignId: string): Promise<Encounter[]>
  getEncounterView(campaignId: string): Promise<EncounterView | null>
  saveEncounterView(campaignId: string, v: EncounterView): Promise<void>
  saveEncounter(campaignId: string, e: Partial<Pick<Encounter, 'id' | 'name' | 'units' | 'active' | 'environments' | 'loot' | 'notes' | 'stage' | 'start_fear'>>): Promise<Encounter>
  deleteEncounter(id: string): Promise<void>
  listCustomAdversaries(): Promise<Adversary[]>
  saveCustomAdversary(a: Adversary): Promise<Adversary>
  deleteCustomAdversary(id: string): Promise<void>
  /** Compendio homebrew della campagna (solo master). */
  listCampaignHomebrew(campaignId: string): Promise<Homebrew[]>
  saveCampaignHomebrew(campaignId: string, h: Homebrew): Promise<Homebrew>
  deleteCampaignHomebrew(id: string): Promise<void>

  listCountdowns(campaignId: string): Promise<Countdown[]>
  saveCountdown(campaignId: string, c: CountdownInput): Promise<Countdown>
  deleteCountdown(id: string): Promise<void>

  /** Tiro Combinato su invito */
  getActiveTag(campaignId: string): Promise<TagTeam | null>
  tagOpen(characterId: string): Promise<TagTeam>
  tagJoin(tagId: string, characterId: string): Promise<TagTeam>
  tagCancel(tagId: string): Promise<void>
  tagSetDifficulty(tagId: string, difficulty: number): Promise<void>
  tagRoll(tagId: string, characterId: string, modifier: number, label: string, manual?: { hope: number; fear: number }): Promise<Roll>
  tagResolve(tagId: string, rollId: string): Promise<TagTeam>
  /** Serafino: 3 Speranza per togliere 1 PF a un alleato */
  protectLife(fromId: string, toId: string): Promise<void>
  listRolls(campaignId: string, limit?: number): Promise<Roll[]>
  /** solo master: elimina il tiro e, se revert, toglie Speranza/Paura che aveva dato */
  undoRoll(rollId: string, revert: boolean): Promise<void>
  listRecaps(campaignId: string): Promise<Recap[]>
  saveRecap(campaignId: string, r: Partial<Pick<Recap, 'id' | 'number' | 'title' | 'played_on' | 'body'>>): Promise<Recap>
  deleteRecap(id: string): Promise<void>

  listMaps(campaignId: string): Promise<GameMap[]>
  addMap(campaignId: string, title: string, imageUrl: string): Promise<GameMap>
  updateMap(id: string, patch: Partial<Pick<GameMap, 'title' | 'locked' | 'active' | 'fog_on' | 'fog' | 'fog_cols' | 'fog_rows' | 'fog_auto' | 'walls' | 'wall_cols' | 'wall_rows' | 'rooms' | 'room_reveal' | 'rooms_manual' | 'dim_explored'>>): Promise<void>
  setActiveMap(id: string): Promise<void>
  deleteMap(m: GameMap): Promise<void>
  listTokens(mapId: string): Promise<MapToken[]>
  addTokens(map: GameMap, tokens: NewMapToken[]): Promise<void>
  updateToken(id: string, patch: Partial<Pick<MapToken, 'label' | 'color' | 'size' | 'image_url'>>): Promise<void>
  /** path: punti intermedi [x1, y1, x2, y2…] per svelare la strada con la visione dei PG. */
  moveToken(id: string, x: number, y: number, path?: number[]): Promise<void>
  deleteToken(id: string): Promise<void>
  mapLive(campaignId: string, h: MapLiveHandlers): MapLive
  /** Codice dello schermo esterno (il master lo crea o lo rinnova). */
  screenCode(campaignId: string, regenerate?: boolean): Promise<string>
  /** Stato della mappa in tavola per lo schermo esterno: null se il codice non esiste. */
  screenState(code: string): Promise<ScreenState | null>
  listMedia(campaignId: string): Promise<Media[]>
  addMedia(campaignId: string, items: NewMedia[]): Promise<Media[]>
  updateMedia(id: string, patch: Partial<Pick<Media, 'title' | 'album' | 'sort'>>): Promise<void>
  deleteMedia(m: Media): Promise<void>
  uploadMedia(campaignId: string, file: Blob, name: string): Promise<string>

  subscribe(campaignId: string, h: RealtimeHandlers): () => void
}

/** Forma Bestiale in corso: forma scelta, forma di partenza (evoluta), forme/privilegi/vantaggi scelti (ibrido), tratto di Evoluzione. */
export interface BeastState {
  id: string
  base?: string
  forms?: string[]
  feats?: string[]
  advs?: string[]
  evo?: TraitKey
}

/** Richiesta di una prova di Kids on Brooms. */
export interface KobRollReq { label: string; sides: 4 | 6 | 8 | 10 | 12 | 20; target: number | null; half?: boolean; magic?: boolean; bonus?: number; tokens?: number; tokenValue?: number; help?: number; penalty?: number; stat?: string; mode?: 'pensata' | 'avventata'; gain?: number }
/** Un contributo alla creazione condivisa di Kids on Brooms (author_id nullo = anonimo). */
export interface KobEntryRow { id: string; campaign_id: string; kind: string; slot: string; text: string; data: Record<string, unknown>; author_id: string | null; created_at: string; updated_at: string }
