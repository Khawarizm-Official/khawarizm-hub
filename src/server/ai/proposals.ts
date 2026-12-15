import { fail } from '@/server/api/http';
import * as content from '@/server/content/content-service';
import { cleanFields } from '@/server/content/validate';
import { db } from '@/server/db';
import { settings as settingsSchema } from '@/shared/schema';
import type { AiToken, Proposal, ProposalInput } from './types';

/** Queues a change for the owner to approve ("approval" mode permissions). */
export async function propose(token: AiToken, input: ProposalInput): Promise<Proposal> {
  const proposal: Proposal = {
    id: content.newId('prp'),
    status: 'pending',
    createdAt: content.now(),
    tokenId: token.id,
    tokenName: token.name,
    ...input,
  };
  await db.proposals.put(proposal);
  return proposal;
}

export function listProposals(): Promise<Proposal[]> {
  return db.proposals.list();
}

async function applyProposal(proposal: Proposal): Promise<void> {
  const { kind, collection, targetId, payload, group, baseVersion } = proposal;
  const options = { by: 'approval:' + proposal.tokenName, expectedVersion: baseVersion };
  if (kind === 'create' && collection)
    proposal.result = (await content.create(collection, payload, options)).id;
  else if (kind === 'update' && collection && targetId)
    await content.update(collection, targetId, payload, options);
  else if (kind === 'delete' && collection && targetId)
    await content.remove(collection, targetId, options);
  else if (kind === 'settings' && group) {
    const values = cleanFields(settingsSchema[group].fields, payload, { partial: true });
    await content.saveSettings({ [group]: values });
  }
}

/** Approves (runs) or rejects a pending proposal. */
export async function decide(id: string, approve: boolean): Promise<Proposal> {
  const proposal = await db.proposals.get(id);
  if (!proposal) throw fail(404, 'not_found', 'Proposal not found');
  if (proposal.status !== 'pending') throw fail(409, 'already_decided', 'Already decided');
  proposal.decidedAt = content.now();
  if (!approve) {
    proposal.status = 'rejected';
  } else {
    try {
      await applyProposal(proposal);
      proposal.status = 'approved';
    } catch (error) {
      proposal.status = 'failed';
      proposal.error = error instanceof Error ? error.message : String(error);
    }
  }
  if (
    (proposal.status === 'rejected' || proposal.status === 'failed') &&
    proposal.collection === 'opportunities' &&
    proposal.payload
  ) {
    const gallery = Array.isArray(proposal.payload.gallery) ? proposal.payload.gallery : [];
    await content.removeUnreferencedThumbnails([proposal.payload.thumbnail, ...gallery]);
  }
  await db.proposals.put(proposal);
  return proposal;
}
