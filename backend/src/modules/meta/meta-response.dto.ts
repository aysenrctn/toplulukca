import { ApiProperty } from '@nestjs/swagger';
import { BRAND_COLORS, type BrandColor } from '../communities/brand-colors.js';
import {
  type CategoryKey,
  CATEGORY_KEYS,
  type City,
} from './meta.constants.js';

export class CategoryDto {
  @ApiProperty({ enum: CATEGORY_KEYS, example: 'teknoloji' })
  key: CategoryKey;

  @ApiProperty({ example: 'Teknoloji' })
  label: string;
}

/** `GET /meta` yanıtı (plan 7.11). */
export class MetaResponseDto {
  @ApiProperty({
    description: '81 il, Türkçe alfabe sırasıyla',
    type: [String],
    example: ['Adana', 'Adıyaman', 'Afyonkarahisar'],
  })
  cities: readonly City[];

  @ApiProperty({ type: [CategoryDto] })
  categories: readonly CategoryDto[];

  @ApiProperty({
    description: 'Topluluk rengi (brandColor) için izinli değerler',
    enum: BRAND_COLORS,
    isArray: true,
  })
  brandColors: readonly BrandColor[];
}
