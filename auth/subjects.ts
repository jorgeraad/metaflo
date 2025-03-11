import { object, string } from "valibot";
import { createSubjects } from "@openauthjs/openauth/subject";

/**
 * Define the subjects (user types) for our authentication system.
 * These define the shape of the user data we'll be working with.
 */
export const subjects = createSubjects({
  user: object({
    id: string(),
    email: string(),
    name: string(),
    picture: string([]),
  }),
});
