import React from 'react';
import {discountPercent, formatPrice, shortPlatform, subscriptionTerm} from '../../../pages/Main/catalogSections';
import {releaseInfo} from '../../../pages/Product/productView';
import Cover from '../../ui/Cover';
import MembershipBadge from '../../../shared/ui/MembershipBadge/MembershipBadge';
import OriginMark from './OriginMark';
import RouteLink from '../../ui/RouteLink';
import {useStructureStore} from '../../../store/useStructureStore';
import {productRoute} from '../../../shared/lib/pageRoutes';
import style from './Storefront.module.scss';

export default function OfferCard({
    offer,
    onOpen,
    showOrigin = true,
    showRelease = false,
    preorderCatalog = false,
    index = 0
}) {
    const {product, price, oldPrice, origins} = offer;
    const catalogs = useStructureStore((store) => store.catalogs);
    const href = productRoute(origins[0]?.product || product, catalogs) || `/card/${product.id}`;

    const percent = discountPercent(price, oldPrice);
    const platform = shortPlatform(product.platform);
    const term = subscriptionTerm(product);
    const origin = origins[0] || null;
    const alsoIn = origins.length - 1;
    const release = showRelease ? releaseInfo(product, preorderCatalog) : null;
    const preOrder = release?.date && (release.isPreOrder || preorderCatalog) ? release.label : null;
    const kind = String(product.typeLabel || '').trim();

    return (
        <RouteLink to={href} className={style.card} style={{'--i': index}} onOpen={() => onOpen?.(offer)}>
            <Cover src={product.image} className={style.cover}>
                {preOrder ? (
                    <span className={showOrigin && origin ? `${style.release} ${style.releaseLow}` : style.release}>
                        {release.date ? `Выход ${preOrder}` : preOrder}
                    </span>
                ) : null}

                {showOrigin && origin ? <OriginMark origin={origin} className={style.originBadge}/> : null}

                {term ? <span className={style.term}>{term}</span> : null}
                {platform ? <span className={style.platform}>{platform}</span> : null}

                <MembershipBadge product={product} className={style.membership}/>

                {alsoIn > 0 ? (
                    <span className={style.splitHint}>Выбрать витрину · {origins.length}</span>
                ) : null}
            </Cover>

            <div className={style.cardBody}>
                {kind ? <span className={style.kind}>{kind}</span> : null}
                <span className={style.name}>{product.name}</span>

                <span className={style.prices}>
                    <span className={style.price}>
                        {alsoIn > 0 ? <span className={style.from}>от </span> : null}
                        {formatPrice(price)}
                    </span>
                    {percent > 0 ? <span className={style.discount}>−{percent}%</span> : null}
                </span>

                {percent > 0 && oldPrice ? (
                    <span className={style.oldPrice}>{formatPrice(oldPrice)}</span>
                ) : null}
            </div>
        </RouteLink>
    );
}
