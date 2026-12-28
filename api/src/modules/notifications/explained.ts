import { badRequest } from '@common/errors/api.errors';
import { DeliveryError } from './delivery-error';

export const explained = async <T>(work: Promise<T>): Promise<T> => {
  try {
    return await work;
  } catch (error) {
    if (error instanceof DeliveryError) {
      throw badRequest('sending_failed', error.reason);
    }
    throw error;
  }
};
