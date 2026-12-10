import React from 'react';
import BannerVideo from '../../shared/ui/BannerVideo/BannerVideo';
import ProductCard from './ProductCard';
import SubscriptionRail from './SubscriptionRail';
import {cleanPath, isBannerBlock, isSubscription} from './catalogSections';
import style from './CatalogSection.module.scss';

const PREVIEW_LIMIT = 6;

export default function CatalogSection({section, onOpenCatalog, onOpenSubscriptionCatalog, onOpenProduct}) {
    const {block, path, products} = section;
    const isSubscriptionShelf = products.length > 0 && products.every(isSubscription);

    if (isBannerBlock(block)) {
        const clickable = block.type === 'banner-clickable';

        return (
            <div
                className={`${style.banner} ${clickable ? style.bannerClickable : ''}`}
                style={{
                    ...(block.backgroundColor && block.backgroundColor !== 'none'
                        ? {backgroundColor: block.backgroundColor}
                        : null),
                    position: 'relative', overflow: 'hidden',
                    ...((block.poster || block.url) ? {backgroundImage: `url(${block.poster || block.url})`} : null)
                }}
                onClick={clickable ? () => onOpenCatalog(cleanPath(block.path)) : undefined}
                role={clickable ? 'button' : undefined}
                aria-label={clickable ? block.name || 'Баннер' : undefined}
            ><BannerVideo src={block.videoUrl} poster={block.poster || block.url}/></div>
        );
    }

    if (isSubscriptionShelf) {
        return (
            <section className={style.section}>
                <div className={style.head}>
                    {block.imageIcon ? (
                        <span className={style.icon} style={{backgroundImage: `url(${block.imageIcon})`}} aria-hidden="true"/>
                    ) : null}
                    <h2 className={style.title}>{block.name}</h2>
                </div>

                <SubscriptionRail
                    products={products}
                    catalogPath={path}
                    title={block.name}
                    onOpen={onOpenProduct}
                />

                <div className={style.footer}>
                    <button
                        type="button"
                        className={style.open}
                        onClick={() => onOpenSubscriptionCatalog(path)}
                    >
                        Все тарифы и сроки
                    </button>
                </div>
            </section>
        );
    }

    return (
        <section className={style.section}>
            <div className={style.head}>
                {block.imageIcon ? (
                    <span className={style.icon} style={{backgroundImage: `url(${block.imageIcon})`}} aria-hidden="true"/>
                ) : null}
                <h2 className={style.title}>{block.name}</h2>
            </div>

            <div className={style.row}>
                {products.slice(0, PREVIEW_LIMIT).map((product) => (
                    <ProductCard key={product.id} product={product} onOpen={onOpenProduct}/>
                ))}
            </div>

            <div className={style.footer}>
                <button type="button" className={style.open} onClick={() => onOpenCatalog(path)}>
                    Открыть каталог
                </button>
            </div>
        </section>
    );
}
