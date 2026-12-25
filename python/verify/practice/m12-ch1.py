# ---- tests
def read(*texts):
    """each text with what the function makes of it"""
    return {t: raised(lambda: you.parse_amount(t)) for t in texts}




from decimal import Decimal

good = {'12.50': Decimal('12.50'), ' 7 ': Decimal('7.00'), '1,250.00': Decimal('1250.00'), '999,999.99': Decimal('999999.99')}


def refused(*texts):
    return {t: Raises('ValueError') for t in texts}


def exact(answer):
    """Decimal('7') and Decimal('7.00') are equal, and only one of them has two places. So compare the text of the value."""
    return {t: v if isinstance(v, Raises) else repr(v) for t, v in answer.items()}


case('amounts to accept', "parse_amount(text) for '12.50', ' 7 ', '1,250.00' and '999,999.99'", lambda: exact(read(*good)), exact(good), page=True, why='The result is a `Decimal` with two places, built from text. `7` becomes `7.00`.')
case('amounts to refuse', "parse_amount(text) for '12,50', '1.234' and '1,25.0'", lambda: exact(read('12,50', '1.234', '1,25.0')), exact(refused('12,50', '1.234', '1,25.0')), page=True,
     why='`12,50` is 12.50 with the comma of another country. If you remove the comma, you read 1,250, one hundred times too much.')
case('thousands with no comma, and one decimal', "parse_amount(text) for '1250.00', '48000' and '0.5'", lambda: exact(read('1250.00', '48000', '0.5')), {'1250.00': "Decimal('1250.00')", '48000': "Decimal('48000.00')", '0.5': "Decimal('0.50')"},
     why='The comma is allowed, and it is not needed.')
case('no amount at all', "parse_amount(text) for 'abc', '', ',100' and '1,2345'", lambda: exact(read('abc', '', ',100', '1,2345')), exact(refused('abc', '', ',100', '1,2345')), why='An empty text is no zero. A group behind a comma has exactly three digits, and the first group has at least one.')
case('texts that Decimal can read', "parse_amount(text) for '1e5', '1_000', 'NaN' and '-5'", lambda: exact(read('1e5', '1_000', 'NaN', '-5')), exact(refused('1e5', '1_000', 'NaN', '-5')),
     why="`Decimal('1e5')` is 100,000 and `Decimal('NaN')` is not even a number. Check that the text has only digits before you build the `Decimal`.")
# ---- right: Check the digits and the groups, then build the Decimal
# ---- wrong: Remove the commas, and let Decimal decide
from decimal import Decimal, InvalidOperation


def parse_amount(text):
    try:
        amount = Decimal(text.strip().replace(",", ""))
    except InvalidOperation:
        raise ValueError(f"not an amount: {text!r}") from None
    if -amount.as_tuple().exponent > 2:
        raise ValueError(f"more than two decimals: {text!r}")
    return amount.quantize(Decimal("0.01"))
# ---- wrong: One pattern, with a comma after every three digits
import re
from decimal import Decimal


def parse_amount(text):
    clean = text.strip()
    if not re.fullmatch(r"\d{1,3}(,\d{3})*(\.\d{1,2})?", clean):
        raise ValueError(f"not an amount: {text!r}")
    return Decimal(clean.replace(",", "")).quantize(Decimal("0.01"))
# ---- mutant: forgets the two places
.quantize(Decimal("0.01"))
# =>

