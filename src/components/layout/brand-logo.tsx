import styles from "./brand-logo.module.scss";

export const SITE_NAME = "بِيُسر";

export function BrandLogo() {
  return <span className={styles.logo} aria-hidden="true" />;
}
