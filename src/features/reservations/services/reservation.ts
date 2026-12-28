import { get, del } from '@/libs/fetch';
import type {
  ReservationWithListing,
  ReservationCheck,
} from '@/features/reservations/types/reservation';

const BASE_URL = '/api/reservations';

export const getActiveReservations = async (): Promise<ReservationWithListing[]> =>
  get<ReservationWithListing[]>(BASE_URL);

export const releaseAllReservations = async (): Promise<{ success: boolean }> =>
  del<{ success: boolean }>(BASE_URL);

export const releaseReservation = async (listingId: string): Promise<{ success: boolean }> =>
  del<{ success: boolean }>(`${BASE_URL}/${listingId}`);

export const checkReservation = async (listingId: string): Promise<ReservationCheck> =>
  get<ReservationCheck>(`${BASE_URL}/check/${listingId}`);
