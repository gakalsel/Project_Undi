// Tipe bersama untuk client & server. Jangan import 'server-only' di file ini.
export type DrawWinner = { position: number; nrp: string; name: string }

export type PublicDraw = { drawNumber: number; winners: DrawWinner[] }
