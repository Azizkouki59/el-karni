import { Component, type ReactNode } from 'react';
import type { Shop } from '../domain/types';
import { S } from '../strings';
import { useShop } from './data';
import { type Notice, type Route, useNavigation } from './navigation';
import { Credit } from './screens/Credit';
import { EditCustomer, NewCustomer } from './screens/CustomerForm';
import { CustomerPage } from './screens/CustomerPage';
import { Customers } from './screens/Customers';
import { Payment } from './screens/Payment';
import { ProductPage } from './screens/ProductPage';
import { Settings } from './screens/Settings';
import { Stock } from './screens/Stock';
import { Today } from './screens/Today';
import { Welcome } from './screens/Welcome';

export function App() {
  return (
    <LoadFailure>
      <Main />
    </LoadFailure>
  );
}

function Main() {
  const shop = useShop();
  const { route, notice } = useNavigation();
  if (shop === undefined) return null;
  if (shop === null) return <Welcome />;
  return <CurrentScreen key={JSON.stringify(route)} route={route} notice={notice} shop={shop} />;
}

function CurrentScreen({ route, notice, shop }: { route: Route; notice: Notice | null; shop: Shop }) {
  switch (route.screen) {
    case 'customers': return <Customers shop={shop} />;
    case 'customer': return <CustomerPage id={route.id} shop={shop} notice={notice} />;
    case 'credit': return <Credit id={route.id} />;
    case 'payment': return <Payment id={route.id} />;
    case 'new-customer': return <NewCustomer />;
    case 'edit-customer': return <EditCustomer id={route.id} />;
    case 'stock': return <Stock />;
    case 'product': return <ProductPage id={route.id} />;
    case 'today': return <Today />;
    case 'settings': return <Settings shop={shop} />;
  }
}

/** If the database cannot be read, say so clearly and warn against clearing data. */
class LoadFailure extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="screen">
        <main className="body">
          <h2>{S.loadFailed}</h2>
          <div className="error">{S.loadFailedHelp}</div>
          <button type="button" className="button solid" onClick={() => location.reload()}>{S.reload}</button>
        </main>
      </div>
    );
  }
}
