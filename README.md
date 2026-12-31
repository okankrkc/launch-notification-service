# Launch Notification Service

**Okan Karakoç** · [LinkedIn](https://www.linkedin.com/in/okankarakoc/) · [All projects](https://github.com/okankrkc/commerce-toolkit)

A Google Apps Script service that reads the launch sheet every 10 minutes and emails the right person.

> 🇹🇷 Sıra kime geçtiyse ona mail atar, sorunları bildirir, her sabah özet gönderir.

- New product, handover, problem and morning digest emails
- Test mode sends every email only to the account owner
- If an email fails, the change is not marked as sent, so it is retried on the next run
- Several recipients per stage and a custom sender address through Gmail

**Setup:** create an Apps Script project, add `Code.gs` and `appsscript.json`, enable the Gmail advanced service, set `YOUR_SPREADSHEET_ID` and `YOUR_DEPLOYMENT_ID`, then run `kurulum`. The spreadsheet needs the sheets `Ürünler` and `Ayarlar`.

## Notes

- Company names, credentials and business data have been removed. All sample data is fictional.
- Code comments, identifiers and interface text are in Turkish, as in the original project.
- Requirements, business rules and testing by Okan Karakoç. Code developed with Claude (AI).
- No license is granted yet. Please contact me before reusing the code.
