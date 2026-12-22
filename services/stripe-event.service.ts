import { prisma } from '@/lib/prisma'

export async function isEventProcessed(eventId: string): Promise<boolean> {
  const event = await prisma.stripeEvent.findUnique({ where: { id: eventId } })
  return event !== null
}

export async function recordProcessedEvent(eventId: string, type: string): Promise<void> {
  try {
    await prisma.stripeEvent.create({ data: { id: eventId, type } })
  } catch (e: unknown) {
    const prismaError = e as { code?: string }
    if (prismaError?.code !== 'P2002') throw e
  }
}
