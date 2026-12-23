import { Module } from '@nestjs/common';

import { VaultModule } from '@core/vault/vault.module';
import { AuthController } from './auth.controller';
import { DeviceKeysService } from './device-keys.service';
import { FlowStore } from './flow-store.service';
import { IdentityProvidersService } from './identity-providers.service';
import { InvitationsService } from './invitations.service';
import { NativeClientsService } from './native-clients.service';
import { OAuthService } from './oauth.service';
import { PasskeysService } from './passkeys.service';
import { SignInService } from './sign-in.service';
import { UsersService } from './users.service';
import { WellKnownController } from './well-known.controller';

@Module({
  imports: [VaultModule],
  controllers: [AuthController, WellKnownController],
  providers: [
    FlowStore,
    UsersService,
    InvitationsService,
    IdentityProvidersService,
    NativeClientsService,
    SignInService,
    OAuthService,
    PasskeysService,
    DeviceKeysService,
  ],
  exports: [
    UsersService,
    InvitationsService,
    IdentityProvidersService,
    NativeClientsService,
    PasskeysService,
    DeviceKeysService,
  ],
})
export class AuthModule {}
