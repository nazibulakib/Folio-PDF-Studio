import 'package:flutter_test/flutter_test.dart';
import 'package:folio_pdf_studio/main.dart';

void main() {
  testWidgets('Folio smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const FolioPdfApp());
    expect(find.text('Folio'), findsWidgets);
  });
}
