import { z } from 'zod';

/**
 * Walidacja identyfikatorów z Postgresa. `gen_random_uuid()` produkuje UUID v4,
 * ale `zod.uuid()` przepuści v1–v5 (na wypadek gdyby default kiedykolwiek się
 * zmienił). Używane w route handlerach do odrzucania śmieciowego `id` zanim
 * dotkniemy bazy.
 */
export const uuidSchema = z.string().uuid();
