import type { GatewayRedirect } from '~/utils/payment'

/** `POST /api/payment/pay` request body (2026-12-16 contract). */
export interface PaymentPayInput {
  /** Amount in Tomans; must be at least 1000. */
  amount: number
  /** Gateway key (e.g. `myCredit`, `mellat`). */
  bank: string
  relateTo: 'order_payment' | 'charge_credit'
  relateId: number | string
  useCredit?: boolean
  device?: 'web' | 'app' | 'android' | 'ios'
  description?: string
  moreData?: unknown
}

/**
 * Unified payment starter (`POST /api/payment/pay`, auth).
 *
 * Returns the same gateway hand-off shape as checkout / wallet charge
 * (`data.url` / `data.token`); a wallet payment settles immediately and returns
 * the front result URL. Use {@link redirectToGateway} to hand the browser over.
 */
export function usePayment() {
  const api = useApi()

  async function pay(input: PaymentPayInput): Promise<GatewayRedirect> {
    const res = await api.post<GatewayRedirect>('/payment/pay', {
      amount: Math.ceil(input.amount),
      bank: input.bank,
      relate_to: input.relateTo,
      relate_id: String(input.relateId),
      ...(input.useCredit != null ? { use_credit: input.useCredit } : {}),
      device: input.device ?? 'web',
      ...(input.description ? { description: input.description } : {}),
      ...(input.moreData != null ? { more_data: input.moreData } : {}),
    })

    if (!res.data) throw new Error(res.message || 'شروع پرداخت انجام نشد.')
    return res.data
  }

  return { pay }
}
