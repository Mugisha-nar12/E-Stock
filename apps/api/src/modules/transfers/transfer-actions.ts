import {
  roleHasPermission,
  type Role,
  type TransferAction,
  type TransferStatus,
} from '@e-stock/contracts';

/** The status that each action needs, and the one that it leads to. */
export const transitions = {
  APPROVE: { from: ['PENDING_APPROVAL'], to: 'APPROVED' },
  REJECT: { from: ['PENDING_APPROVAL'], to: 'REJECTED' },
  SEND: { from: ['APPROVED'], to: 'IN_TRANSIT' },
  RECEIVE: { from: ['IN_TRANSIT'], to: 'RECEIVED' },
  CANCEL: { from: ['PENDING_APPROVAL', 'APPROVED'], to: 'CANCELLED' },
} as const satisfies Record<TransferAction, { from: TransferStatus[]; to: TransferStatus }>;

/** How a person relates to one transfer. They work at one of its locations, or at both. */
export interface TransferParty {
  role: Role;
  worksAtSource: boolean;
  worksAtDestination: boolean;
  isRequester: boolean;
}

export function isPossible(action: TransferAction, status: TransferStatus): boolean {
  const from: readonly TransferStatus[] = transitions[action].from;
  return from.includes(status);
}

export function mayPerform(action: TransferAction, party: TransferParty): boolean {
  const canApprove = roleHasPermission(party.role, 'transfers.approve');
  switch (action) {
    case 'APPROVE':
    case 'REJECT':
      return canApprove;
    case 'SEND':
      return party.worksAtSource;
    case 'RECEIVE':
      return party.worksAtDestination;
    case 'CANCEL':
      return canApprove || party.isRequester;
  }
}
