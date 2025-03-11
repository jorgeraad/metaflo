# Metaflo Authentication System

This directory contains the authentication server for Metaflo, using SST's Auth component with OpenAuth.

## Setup

1. Install dependencies:

   ```
   npm install
   ```

2. Configure environment variables:

   Create a `.env.local` file in the project root with the following variables:

   ```
   GOOGLE_CLIENT_ID=your_google_client_id
   GOOGLE_CLIENT_SECRET=your_google_client_secret
   ```

   You can obtain these credentials from the [Google Cloud Console](https://console.cloud.google.com/):

   - Create a new project
   - Go to "APIs & Services" > "Credentials"
   - Create an OAuth 2.0 Client ID
   - Set the Authorized redirect URIs to include:
     - `http://localhost:3000/api/auth/callback` (for local development)
     - `https://your-deployed-domain.com/api/auth/callback` (for production)

## Architecture

The authentication system consists of:

1. **Auth Server**: An OpenAuth issuer that handles authentication flows
2. **Client Integration**: Components for Next.js to interact with the auth server
3. **Server Integration**: Middleware for the GraphQL API to verify authentication

## Adding Additional Providers

To add a new authentication provider:

1. Create a new provider file in `auth/providers/`, similar to `google.ts`
2. Import and add the provider to the `providers` object in `auth/index.ts`
3. Add provider-specific handling in the `success` callback

## Usage in the Application

### Client-side

```typescript
// For login button
import { LoginButton } from '@/app/auth/components';

// Inside a component
<LoginButton variant="primary" label="Sign in with Google" />

// To access the current user
import { useAuth } from '@/app/auth/components';

function MyComponent() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <div>Loading...</div>;

  return user ? <div>Hello, {user.name}</div> : <div>Not logged in</div>;
}
```

### Server-side

```typescript
// In server components
import { auth } from '@/app/auth/actions';

export default async function ServerComponent() {
  const user = await auth();

  return user ? <div>Logged in as {user.email}</div> : <div>Not logged in</div>;
}

// In GraphQL resolvers
import { requireAuth } from '@/server/auth/middleware';

const resolvers = {
  Query: {
    // This resolver requires authentication
    me: requireAuth((parent, args, context) => {
      return context.user;
    }),

    // This resolver is public
    publicData: () => {
      return { message: "This is public" };
    }
  }
};
```

## Security Considerations

- Access tokens are short-lived and stored in HTTP-only cookies
- Authentication state is managed server-side with secure tokens
- Server validates tokens for each protected operation
- All authentication flows use HTTPS in production
