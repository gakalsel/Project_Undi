import 'server-only'
import QRCode from 'qrcode'

export async function qrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, { width: 600, margin: 1, errorCorrectionLevel: 'M' })
}
