# Clause maps

One file per applicable norm, `<ID>.md` (for example `NORM-GDPR.md`), written in step NL2 of [../norms.md](../norms.md).

Form of each file: a table with columns Clause, What it asks of this app, Existing cover (NF row, threat row, F requirement, rule), State (`Covered` and nothing more, or `Gap` or `Not applicable` with the reason), Deadline (for a `Gap`, a day such as 2027-04-01, from the severity of its NF row). A clause that is covered in part is a `Gap`. A covered clause names a requirement with a measure, a rule or a document; a threat row that is open covers nothing. The check refuses anything else, and any other file in this folder (NF-OPS46).

**The ID of a clause** is the norm's ID, a space, and the text of its Clause cell: `NORM-GDPR Art. 30`. A specification or an NF row names it in exactly this form. Door of roses then links the two ([vv-method.md](../../verification/vv-method.md) s. 12).
