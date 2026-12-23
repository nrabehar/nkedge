import { Controller, Get, Header, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Public } from '@core/auth/access.decorators';
import { PrismaService } from '@core/database/prisma.service';

@ApiTags('well-known')
@Public()
@Controller({ path: '.well-known', version: VERSION_NEUTRAL })
export class WellKnownController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('apple-app-site-association')
  @Header('Content-Type', 'application/json')
  async appleAssociation() {
    const apps = await this.prisma.nativeClient.findMany({
      where: { enabled: true, platform: 'ios' },
      select: { appId: true },
    });
    const appIds = apps.map((app) => app.appId);
    return {
      applinks: {
        details: [{ appIDs: appIds, components: [{ '/': '/auth/*' }] }],
      },
      webcredentials: { apps: appIds },
    };
  }

  @Get('assetlinks.json')
  async assetLinks() {
    const apps = await this.prisma.nativeClient.findMany({
      where: { enabled: true, platform: 'android' },
      select: { appId: true, certificateHashes: true },
    });
    return apps.map((app) => ({
      relation: [
        'delegate_permission/common.handle_all_urls',
        'delegate_permission/common.get_login_creds',
      ],
      target: {
        namespace: 'android_app',
        package_name: app.appId,
        sha256_cert_fingerprints: app.certificateHashes,
      },
    }));
  }
}
