import { useState } from 'react';
import { APP_NAME } from '../../config';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { requestPersistence } from '../../storage-safety';
import { S } from '../../strings';
import { useAccount } from '../../sync/account';
import { GoogleButton } from '../GoogleButton';
import { ActionBar, ErrorBox, NoticeBox, TextField } from '../parts';
import { RestoreButton } from '../RestoreButton';
import { Screen } from '../Screen';
import { UpdateNotice } from '../UpdateNotice';
import { useAction } from '../useAction';

/** First run: the shop's name, and the app is ready. */
export function Welcome() {
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();
  const account = useAccount();
  // The account may already hold a shop: wait for the answer before creating another.
  const fetching = account.status === 'signed_in' && (account.sync.kind === 'waiting' || account.sync.kind === 'busy');
  const start = () =>
    run(async () => {
      await actions.setUpShop(db, name.trim());
      void requestPersistence();
    });

  return (
    <Screen
      head={{ top: S.welcome.top, big: name.trim() || APP_NAME, isName: true, sub: S.welcome.sub }}
      bar={
        <ActionBar
          message={error ?? S.welcome.shopHint} tone={error ? 'red' : 'blue'} buttonTone="blue"
          button={S.welcome.start} disabled={busy || fetching || !name.trim()} onPress={start}
        />
      }
    >
      <UpdateNotice />
      {fetching && <NoticeBox notice={{ text: S.welcome.fetching }} busy />}
      {account.status === 'signed_in' && account.sync.kind === 'no_shop' && <NoticeBox notice={{ text: S.welcome.signedIn(account.email) }} />}
      {account.status === 'signed_in' && account.sync.kind === 'problem' && <ErrorBox text={S.account.failed} />}
      <TextField label={S.welcome.shopName} value={name} onChange={setName} />
      {account.status !== 'signed_in' && (
        <section className="returning">
          <h2>{S.welcome.returning}</h2>
          <GoogleButton label={S.account.haveAccount} />
          <RestoreButton label={S.welcome.haveBackup} />
        </section>
      )}
    </Screen>
  );
}
