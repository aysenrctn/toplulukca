import { Controller, Get, Header } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BRAND_COLORS } from '../communities/brand-colors.js';
import { MetaResponseDto } from './meta-response.dto.js';
import { CATEGORIES, CITIES_ALPHABETICAL } from './meta.constants.js';

/** Plan 7.11: şehir, kategori ve renk listeleri. Giriş gerektirmez. */
@ApiTags('meta')
@Controller('meta')
export class MetaController {
  @Get()
  // Listeler yalnızca yeni sürümle değişir; tarayıcı bir saat önbellekte tutabilir.
  @Header('Cache-Control', 'public, max-age=3600')
  @ApiOperation({ summary: 'Şehir, kategori ve renk listeleri' })
  @ApiOkResponse({ type: MetaResponseDto })
  getMeta(): MetaResponseDto {
    return {
      cities: CITIES_ALPHABETICAL,
      categories: CATEGORIES.map(({ key, label }) => ({ key, label })),
      brandColors: BRAND_COLORS,
    };
  }
}
